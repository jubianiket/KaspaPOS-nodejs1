

'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus, Minus, Trash2, X, Search, Phone, Home, ShoppingBag, History, Table as TableIcon, ChevronLeft, ChevronRight, Users, CheckCircle, Edit } from 'lucide-react';
import { type MenuItem, type Order, menuCategories, type GroupedMenuItem } from '@/lib/data';
import { getMenuItems, createOrder, getOrders, updateOrderStatus } from '@/lib/actions';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/lib/supabase';
import { Bill } from '@/components/pos/bill';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useSearchParams, useRouter } from 'next/navigation';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { useIsMobile } from '@/hooks/use-mobile';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { format } from 'date-fns';
import { TableCard } from '@/components/pos/table-card';
import { PageLayout } from '@/components/layout/page-layout';
import { cn } from '@/lib/utils';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';


interface OrderItem extends MenuItem {
  quantity: number;
}

const statusColors: Record<Order['status'], string> = {
  received: 'bg-blue-500',
  preparing: 'bg-yellow-500',
  ready: 'bg-green-500',
  completed: 'bg-gray-500',
  confirmed: 'bg-purple-500',
  unconfirmed: 'bg-gray-400'
};

const ITEMS_PER_PAGE = 15;
const MAX_SEATS_PER_TABLE = 5;

export default function PosPage() {
  const [menuItems, setMenuItems] = React.useState<MenuItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [activeCategory, setActiveCategory] = React.useState('All');
  const [currentOrder, setCurrentOrder] = React.useState<Order | null>(null);
  const [orderType, setOrderType] = React.useState<'dine-in' | 'delivery' | 'active-orders' | 'table-view'>('dine-in');
  const [selectedTable, setSelectedTable] = React.useState<number | null>(null);
  const [selectedSeats, setSelectedSeats] = React.useState<number[]>([]);
  const [guestCount, setGuestCount] = React.useState<number | null>(null);
  const [isGuestModalOpen, setIsGuestModalOpen] = React.useState(false);

  const [deliveryAddress, setDeliveryAddress] = React.useState('');
  const [deliveryPhone, setDeliveryPhone] = React.useState('');
  const [isBillVisible, setIsBillVisible] = React.useState(false);
  const { toast } = useToast();
  const prevOrderStatus = React.useRef<Order['status'] | undefined>();
  const [billOrder, setBillOrder] = React.useState<Order | null>(null);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [allOrders, setAllOrders] = React.useState<Order[]>([]);
  const searchParams = useSearchParams();
  const router = useRouter();
  const isMobile = useIsMobile();
  const [isOrderSheetOpen, setIsOrderSheetOpen] = React.useState(false);
  const [currentPage, setCurrentPage] = React.useState(1);
  const [portionSelectionItem, setPortionSelectionItem] = React.useState<GroupedMenuItem | null>(null);


  React.useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab === 'active-orders') {
      setOrderType('active-orders');
    } else if (tab === 'table-view') {
        setOrderType('table-view');
    }
  }, [searchParams]);

  const activeOrders = React.useMemo(() => {
    return allOrders.filter(o => o.status !== 'completed');
  }, [allOrders]);
  
  const occupiedTableSeats = React.useMemo(() => {
    const occupied: { [table: number]: number[] } = {};
    activeOrders
      .filter(order => order.type === 'dine-in' && order.table && order.seats && order.status !== 'completed')
      .forEach(order => {
        if (order.table) {
          if (!occupied[order.table]) {
            occupied[order.table] = [];
          }
          occupied[order.table].push(...order.seats!);
        }
      });
    return occupied;
  }, [activeOrders]);
  
  React.useEffect(() => {
    if (currentOrder?.status === 'ready' && prevOrderStatus.current !== 'ready') {
       toast({
        title: `Order #${currentOrder.orderNumber} Ready`,
        description: 'The order is ready to be served or billed.',
      });
    }
    prevOrderStatus.current = currentOrder?.status;
  }, [currentOrder, toast]);


  React.useEffect(() => {
    const fetchInitialData = async () => {
      setLoading(true);
      const [items, fetchedOrders] = await Promise.all([
          getMenuItems(),
          getOrders(),
      ]);
      setMenuItems(items);
      setAllOrders(fetchedOrders);
      setLoading(false);
    };
    fetchInitialData();

    const channel = supabase
      .channel('pos-orders-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE' || payload.eventType === 'DELETE') {
            getOrders().then(fetchedOrders => {
              setAllOrders(fetchedOrders);
              
              const activeOrderId = currentOrder?.id || billOrder?.id;
              
              if (activeOrderId && payload.eventType === 'UPDATE' && payload.new.id === activeOrderId) {
                 const updatedOrder = payload.new as any;
                 const formattedOrder: Order = {
                    id: updatedOrder.id,
                    orderNumber: updatedOrder.id,
                    type: updatedOrder.order_type,
                    table: updatedOrder.table_number,
                    items: updatedOrder.items,
                    timestamp: updatedOrder.date,
                    status: updatedOrder.status,
                    phone_no: updatedOrder.phone_no,
                    address: updatedOrder.address,
                    total: updatedOrder.total,
                    subtotal: updatedOrder.sub_total,
                    tax: updatedOrder.gst,
                    seats: updatedOrder.items.find((i: any) => i.seats)?.seats || [],
                 };
                 if (currentOrder?.id === formattedOrder.id) {
                    setCurrentOrder(formattedOrder);
                 }
              }
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const orderItems = currentOrder?.items.map(orderItem => {
    const menuItem = menuItems.find(mi => mi.name === orderItem.name && mi.portion === orderItem.portion);
    return {
        ...orderItem,
        price: menuItem?.price || 0,
        id: menuItem?.id || 0,
        category: menuItem?.category || 'N/A'
    };
  }) || [];

  const billOrderItems = billOrder?.items.map(orderItem => {
    const menuItem = menuItems.find(mi => mi.name === orderItem.name && mi.portion === orderItem.portion);
    return {
        ...orderItem,
        price: menuItem?.price || 0,
        id: menuItem?.id || 0,
        category: menuItem?.category || 'N/A',
    };
  }) || [];
  
  const groupedMenuItems = React.useMemo(() => {
    const groups: { [key: string]: GroupedMenuItem } = {};
    menuItems.forEach(item => {
        if (!groups[item.name]) {
            groups[item.name] = {
                name: item.name,
                category: item.category,
                portions: [],
            };
        }
        groups[item.name].portions.push({
            id: item.id,
            name: item.portion || 'Regular',
            price: item.price,
        });
    });
    return Object.values(groups);
  }, [menuItems]);


  const filteredItems = React.useMemo(() => {
    let categoryFilteredItems = activeCategory === 'All'
        ? groupedMenuItems
        : groupedMenuItems.filter((item) => item.category === activeCategory);

    if (searchQuery) {
        return categoryFilteredItems.filter(item =>
            item.name.toLowerCase().includes(searchQuery.toLowerCase())
        );
    }

    return categoryFilteredItems;
  }, [activeCategory, groupedMenuItems, searchQuery]);
  
  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, activeCategory]);

  const paginatedItems = React.useMemo(() => {
    return filteredItems.slice(
      (currentPage - 1) * ITEMS_PER_PAGE,
      currentPage * ITEMS_PER_PAGE
    );
  }, [filteredItems, currentPage]);

  const totalPages = Math.ceil(filteredItems.length / ITEMS_PER_PAGE);

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
    }
  };


 const handleAddToOrder = (item: MenuItem) => {
    setCurrentOrder((prevOrder) => {
       const newItems = prevOrder ? [...prevOrder.items] : [];
       const existingItemIndex = newItems.findIndex(i => i.name === item.name && i.portion === item.portion);

       if (existingItemIndex > -1) {
           newItems[existingItemIndex].quantity += 1;
       } else {
           newItems.push({ name: item.name, quantity: 1, price: item.price, portion: item.portion });
       }
       
       const isExistingOrder = prevOrder && !String(prevOrder.id).startsWith('temp-');
       const orderStatus = isExistingOrder ? 'unconfirmed' : (prevOrder?.status === 'confirmed' ? 'confirmed' : 'unconfirmed');

       if (prevOrder) {
           return { ...prevOrder, items: newItems, status: orderStatus };
       }
       
       return {
           id: `temp-${Date.now()}`,
           orderNumber: 0,
           items: newItems,
           status: 'unconfirmed',
           timestamp: new Date().toISOString(),
           type: orderType as 'dine-in' | 'delivery',
           address: orderType === 'delivery' ? deliveryAddress : undefined,
           phone_no: orderType === 'delivery' ? deliveryPhone : undefined,
           table: orderType === 'dine-in' ? selectedTable : undefined,
           seats: orderType === 'dine-in' ? selectedSeats : undefined,
       }
    });
    setPortionSelectionItem(null);
    if (isMobile) {
      setIsOrderSheetOpen(true);
    }
  };

  const handleQuantityChange = (itemName: string, portion: string | undefined, newQuantity: number) => {
     const isOrderSent = currentOrder && (currentOrder.status === 'preparing' || currentOrder.status === 'ready' || currentOrder.status === 'received');
     if (isOrderSent) {
        setCurrentOrder(prevOrder => {
            if (!prevOrder) return null;
            let updatedItems = prevOrder.items.map(item =>
                item.name === itemName && item.portion === portion ? { ...item, quantity: newQuantity } : item
            );
            return {...prevOrder, items: updatedItems, status: 'unconfirmed'}
        });
        return;
     };
    
    setCurrentOrder(prevOrder => {
        if (!prevOrder) return null;
        
        let updatedItems;
        if (newQuantity <= 0) {
            updatedItems = prevOrder.items.filter(item => !(item.name === itemName && item.portion === portion));
        } else {
            updatedItems = prevOrder.items.map(item =>
                item.name === itemName && item.portion === portion ? { ...item, quantity: newQuantity } : item
            );
        }

        if (updatedItems.length === 0) {
            handleClearOrder();
            return null;
        }

        return { ...prevOrder, items: updatedItems };
    });
  };
  
  const handleClearOrder = () => {
    setCurrentOrder(null);
    if(orderType === 'dine-in') {
      setSelectedTable(null);
      setSelectedSeats([]);
      setGuestCount(null);
    }
    if (orderType === 'delivery') {
      setDeliveryAddress('');
      setDeliveryPhone('');
    }
  };
  
  const handleConfirmOrder = () => {
    if (!currentOrder) return;
    
     if (orderType === 'delivery' && (!deliveryPhone || !deliveryAddress)) {
      toast({ variant: "destructive", title: "Missing Information", description: "Please enter phone and address for delivery orders." });
      return;
    }
    
    if (orderType === 'dine-in' && (!selectedTable || selectedSeats.length === 0)) {
      toast({ variant: "destructive", title: "Missing Information", description: "Please select a table and seats for dine-in orders." });
      return;
    }

    setCurrentOrder({ ...currentOrder, status: 'confirmed' });
    toast({ title: 'Order Confirmed', description: 'The order is ready to be sent to the kitchen.' });
  }
  
  const handleModifyOrder = () => {
     if (!currentOrder) return;
     setCurrentOrder({ ...currentOrder, status: 'unconfirmed' });
  }

  const orderTotal = React.useMemo(() => {
    return orderItems.reduce((total, item) => total + (item.price || 0) * item.quantity, 0);
  }, [orderItems]);
  
  const tax = orderTotal * 0.05;
  const totalWithTax = orderTotal + tax;

  const handleSendToKitchen = async () => {
    if (!currentOrder || currentOrder.items.length === 0) {
      toast({ variant: "destructive", title: "Empty Order", description: "Please add items to the order before sending." });
      return;
    }

    const isNewOrder = String(currentOrder.id).startsWith('temp-');
    let finalStatus: Order['status'] = 'received';

    const orderPayload: any = {
      items: currentOrder.items.map(item => ({ name: item.name, quantity: item.quantity, price: item.price, portion: item.portion })),
      sub_total: orderTotal,
      gst: tax,
      total: totalWithTax,
      status: finalStatus,
      order_type: currentOrder.type,
      phone_no: currentOrder.type === 'delivery' ? deliveryPhone : currentOrder.phone_no,
      address: currentOrder.type === 'delivery' ? deliveryAddress : currentOrder.address,
      table_number: currentOrder.table,
    };
    
    // Add seats to the payload items for dine-in
    if (currentOrder.type === 'dine-in' && currentOrder.seats) {
        orderPayload.items.push({ seats: currentOrder.seats });
    }
    
    try {
      const result = isNewOrder
        ? await createOrder(orderPayload)
        : await updateOrderStatus(currentOrder.id, finalStatus, orderPayload);

      if (result) {
          const formattedOrder: Order = {
            id: result.id,
            orderNumber: result.id,
            type: result.order_type,
            table: result.table_number,
            items: result.items,
            timestamp: result.date,
            status: result.status,
            phone_no: result.phone_no,
            address: result.address,
            total: result.total,
            subtotal: result.sub_total,
            tax: result.gst,
            seats: result.items.find((i: any) => i.seats)?.seats || [],
          };
          
          if (isNewOrder) {
            handleClearOrder();
          } else {
             setCurrentOrder(formattedOrder);
          }

          toast({ title: "Order Sent", description: `Order #${formattedOrder.orderNumber} has been sent to the kitchen.` });
          if(isMobile) setIsOrderSheetOpen(false);
      } else {
        throw new Error("No data returned from the server.");
      }
    } catch (error) {
       console.error("Failed to send order:", error);
       toast({ variant: "destructive", title: "Failed to Send Order", description: "There was a problem sending the order. Please try again." });
    }
  };
  
  const handleBillClosed = () => {
    setIsBillVisible(false);
    setBillOrder(null);
  };

  const handleGenerateBill = async (orderToBill: Order) => {
    if (orderToBill) {
      try {
        await updateOrderStatus(orderToBill.id, 'completed');
        
        setBillOrder({ ...orderToBill, status: 'completed' }); 
        setIsBillVisible(true);
        
        // Find if there are other orders for the same table
        const otherOrdersOnTable = allOrders.some(
          o => o.table === orderToBill.table && o.id !== orderToBill.id && o.status !== 'completed'
        );

        if (currentOrder && currentOrder.id === orderToBill.id) {
           // If there are other orders on the same table, don't clear the whole order.
           // This logic might need refinement based on desired multi-order table behavior.
           // For now, we clear if it's the only active order for that table.
           if (!otherOrdersOnTable) {
               handleClearOrder();
           } else {
               // Just remove the billed order from the current view
               setCurrentOrder(null);
           }
        }


        if(isMobile) setIsOrderSheetOpen(false);
      } catch (error) {
         toast({ variant: "destructive", title: "Failed to Generate Bill", description: "Could not update the order status. Please try again." });
      }
    }
  }

  const tableNumbers = Array.from({ length: 12 }, (_, i) => i + 1);
  const seatNumbers = Array.from({ length: MAX_SEATS_PER_TABLE }, (_, i) => i + 1);
  const isOrderSentToKds = currentOrder && currentOrder.status !== 'unconfirmed' && currentOrder.status !== 'confirmed';

  const billSubtotal = billOrderItems.reduce((total, item) => total + (item.price || 0) * item.quantity, 0);
  const billTax = billSubtotal * 0.05;
  const billTotal = billSubtotal + billTax;
  
  const handleNewOrder = () => {
    handleClearOrder();
    setOrderType('dine-in');
  }
  
  const handleViewTableOrder = (order: Order) => {
    setCurrentOrder(order);
    setSelectedTable(order.table || null);
    setSelectedSeats(order.seats || []);
    setGuestCount(order.seats?.length || null);
    setOrderType('dine-in');
    
    const url = new URL(window.location.href);
    url.searchParams.delete('tab');
    router.replace(url.toString(), { scroll: false });
  };
  
  const handleTableSelection = (table: number) => {
    if (currentOrder) return; // Don't allow changing table if order is in progress
    setSelectedTable(table);
    setIsGuestModalOpen(true);
  };
  
  const handleGuestCountSubmit = () => {
    if (guestCount) {
        if (guestCount === availableSeatsForSelectedTable.length) {
            // Auto-select all seats if max guests are chosen
            setSelectedSeats(availableSeatsForSelectedTable);
        } else {
            setSelectedSeats([]); // Clear seats for new selection
        }
        setIsGuestModalOpen(false);
    }
  };

  const handleSeatSelection = (newSeats: string[]) => {
    const seatsAsNumbers = newSeats.map(Number);
    if (guestCount && seatsAsNumbers.length <= guestCount) {
        setSelectedSeats(seatsAsNumbers);
    }
  };

  const handleNewOrderFromTable = (tableNumber: number) => {
    setOrderType('dine-in');
    const url = new URL(window.location.href);
    url.searchParams.delete('tab');
    router.replace(url.toString(), { scroll: false });
    handleTableSelection(tableNumber);
  }

  const availableSeatsForSelectedTable = selectedTable ? seatNumbers.filter(
    seat => !(occupiedTableSeats[selectedTable] || []).includes(seat)
  ) : [];

  const CurrentOrderContent = () => (
     <div className="flex flex-col h-full bg-card">
        <header className="p-4 lg:p-6 flex justify-between items-center border-b">
          <h2 className="text-2xl font-headline font-bold">Current Order</h2>
          {currentOrder && (
            <Button variant="ghost" size="icon" onClick={handleClearOrder} aria-label="Clear Order">
              <X className="h-5 w-5"/>
            </Button>
          )}
        </header>
        <div className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-4">
          {!currentOrder || currentOrder.items.length === 0 ? (
            <div className="text-center text-muted-foreground h-full flex items-center justify-center">
              <p>No items in order.</p>
            </div>
          ) : (
            orderItems.map((item) => (
              <div key={`${item.name}-${item.portion}`} className="flex items-center gap-2 sm:gap-4">
                <div className="flex-1">
                  <p className="font-semibold">{item.name} <span className="text-xs text-muted-foreground">({item.portion})</span></p>
                  <p className="text-sm text-primary">Rs.{item.price ? item.price.toFixed(2) : 'N/A'}</p>
                </div>
                <div className="flex items-center gap-1 sm:gap-2">
                  <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => handleQuantityChange(item.name, item.portion, item.quantity - 1)}><Minus className="h-4 w-4" /></Button>
                  <span className="w-6 text-center">{item.quantity}</span>
                   <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => handleQuantityChange(item.name, item.portion, item.quantity + 1)}><Plus className="h-4 w-4" /></Button>
                </div>
                <p className="font-bold w-14 sm:w-16 text-right">Rs.{((item.price || 0) * item.quantity).toFixed(2)}</p>
                <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive h-7 w-7" onClick={() => handleQuantityChange(item.name, item.portion, 0)}><Trash2 className="h-4 w-4" /></Button>
              </div>
            ))
          )}
        </div>
        
        {currentOrder && currentOrder.items.length > 0 && (
          <footer className="p-4 lg:p-6 border-t bg-card space-y-4">
             {currentOrder.status !== 'unconfirmed' && (
              <div className="flex items-center justify-center font-semibold p-3 bg-blue-100 dark:bg-blue-900/50 rounded-md">
                 <Badge className={`${statusColors[currentOrder.status]} text-white`}>
                    Status: {currentOrder.status.charAt(0).toUpperCase() + currentOrder.status.slice(1)}
                 </Badge>
              </div>
            )}
            <div className="space-y-2">
              <div className="flex justify-between">
                <p>Subtotal</p>
                <p>Rs.{orderTotal.toFixed(2)}</p>
              </div>
              <div className="flex justify-between">
                <p>Tax (5%)</p>
                <p>Rs.{tax.toFixed(2)}</p>
              </div>
              <div className="flex justify-between">
                <p>Discount</p>
                <p>-Rs.0.00</p>
              </div>
            </div>
            <Separator />
            <div className="flex justify-between items-center text-xl font-bold font-headline">
              <p>Total</p>
              <p>Rs.{totalWithTax.toFixed(2)}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button size="lg" variant="secondary" onClick={() => currentOrder && handleGenerateBill(currentOrder)} disabled={!currentOrder}>Generate Bill</Button>
              
              {currentOrder.status === 'unconfirmed' && (
                  <Button size="lg" onClick={handleConfirmOrder}>
                      <CheckCircle className="mr-2 h-4 w-4" /> Confirm Order
                  </Button>
              )}
              
              {currentOrder.status === 'confirmed' && (
                  <>
                    <Button size="lg" variant="outline" onClick={handleModifyOrder}>
                        <Edit className="mr-2 h-4 w-4"/> Modify
                    </Button>
                    <Button size="lg" onClick={handleSendToKitchen}>
                        Send to Kitchen
                    </Button>
                  </>
              )}

              {isOrderSentToKds && (
                 <Button size="lg" onClick={handleSendToKitchen} className="col-span-2">Add More Items</Button>
              )}
            </div>
          </footer>
        )}
     </div>
  );

  return (
    <div className="lg:grid lg:grid-cols-[1fr_380px] h-screen">
      {isBillVisible && billOrder && (
          <Bill order={billOrder} orderItems={billOrderItems} total={billTotal} tax={billTax} subtotal={billSubtotal} onBillClose={handleBillClosed} />
      )}
       <Dialog open={!!portionSelectionItem} onOpenChange={() => setPortionSelectionItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Select Portion for {portionSelectionItem?.name}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-4">
            {portionSelectionItem?.portions.map(portion => {
              const fullMenuItem: MenuItem = {
                id: portion.id,
                name: portionSelectionItem.name,
                price: portion.price,
                category: portionSelectionItem.category,
                portion: portion.name,
              };
              return (
                <Button key={portion.id} variant="outline" size="lg" className="h-auto py-4 flex-col" onClick={() => handleAddToOrder(fullMenuItem)}>
                  <span className="text-base">{portion.name}</span>
                  <span className="text-sm font-semibold text-primary">Rs.{portion.price.toFixed(2)}</span>
                </Button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
      
      <Dialog open={isGuestModalOpen} onOpenChange={setIsGuestModalOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>How many guests for Table {selectedTable}?</DialogTitle>
                <DialogDescription>
                    Select the number of guests. Selecting all {availableSeatsForSelectedTable.length} will book the whole table.
                </DialogDescription>
            </DialogHeader>
            <div className="py-4">
                <Input 
                    type="number" 
                    min="1" 
                    max={availableSeatsForSelectedTable.length} 
                    value={guestCount || ''}
                    onChange={(e) => setGuestCount(Math.min(parseInt(e.target.value, 10), availableSeatsForSelectedTable.length))}
                    placeholder={`Enter number of guests (1-${availableSeatsForSelectedTable.length})`}
                />
            </div>
            <DialogFooter>
                <Button variant="outline" onClick={() => setIsGuestModalOpen(false)}>Cancel</Button>
                <Button onClick={handleGuestCountSubmit} disabled={!guestCount || guestCount <= 0 || guestCount > availableSeatsForSelectedTable.length}>Continue</Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>

      <main className="flex flex-col h-full">
         <PageLayout
            title="Point of Sale"
            description="Select items to build an order."
            actions={(
               <div className="flex flex-col sm:flex-row items-center gap-4">
                 <div className="flex flex-col items-center gap-2 w-full sm:w-auto">
                    <Button onClick={handleNewOrder} className="w-full">New Order</Button>
                    <Tabs value={orderType} onValueChange={(v) => {
                    const newOrderType = v as 'dine-in' | 'delivery' | 'active-orders' | 'table-view';
                    setOrderType(newOrderType);
                    if (newOrderType === 'dine-in' || newOrderType === 'delivery') {
                        handleClearOrder();
                    }
                    const url = new URL(window.location.href);
                    if (newOrderType === 'active-orders' || newOrderType === 'table-view') {
                        url.searchParams.set('tab', newOrderType);
                    } else {
                        url.searchParams.delete('tab');
                    }
                    router.replace(url.toString(), { scroll: false });
                    }} className="w-full">
                    <TabsList className="grid w-full grid-cols-2 lg:grid-cols-4 h-auto lg:h-10">
                        <TabsTrigger value="dine-in" className="h-12 lg:h-auto">Dine In</TabsTrigger>
                        <TabsTrigger value="table-view" className="h-12 lg:h-auto">Table View</TabsTrigger>
                        <TabsTrigger value="delivery" className="h-12 lg:h-auto">Delivery</TabsTrigger>
                        <TabsTrigger value="active-orders" className="h-12 lg:h-auto">Active Orders</TabsTrigger>
                    </TabsList>
                    </Tabs>
                 </div>
              </div>
            )}
         >
          <div className="space-y-4 lg:space-y-6 flex-1 flex flex-col min-h-0">

            {orderType === 'dine-in' && (
              <>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                    <div className="flex items-center gap-2">
                      <Label>Table:</Label>
                      <Select value={selectedTable ? String(selectedTable) : ''} onValueChange={(val) => handleTableSelection(parseInt(val, 10))} disabled={!!currentOrder}>
                      <SelectTrigger className="w-[120px]">
                          <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                          {tableNumbers.map(table => (
                          <SelectItem key={table} value={String(table)}>
                              Table {table}
                          </SelectItem>
                          ))}
                      </SelectContent>
                      </Select>
                    </div>
                    {selectedTable && guestCount && selectedSeats.length < guestCount && (
                      <div className="flex items-center gap-2">
                        <Label>Seats:</Label>
                         <ToggleGroup 
                            type="multiple" 
                            variant="outline" 
                            value={selectedSeats.map(String)} 
                            onValueChange={handleSeatSelection}
                            disabled={!!currentOrder}
                         >
                            {availableSeatsForSelectedTable.map(seat => (
                              <ToggleGroupItem 
                                key={seat} 
                                value={String(seat)}
                                disabled={occupiedTableSeats[selectedTable]?.includes(seat)}
                                aria-label={`Toggle seat ${seat}`}
                              >
                                {seat}
                              </ToggleGroupItem>
                            ))}
                        </ToggleGroup>
                        <span className="text-sm text-muted-foreground">({selectedSeats.length}/{guestCount} selected)</span>
                      </div>
                    )}
                    {selectedTable && guestCount && selectedSeats.length >= guestCount && (
                        <div className="flex items-center gap-2 text-sm">
                            <Users className="h-4 w-4 text-muted-foreground" />
                            <span>Table {selectedTable}, Seats: {selectedSeats.join(', ')}</span>
                        </div>
                    )}
                </div>
              </>
            )}
            
            {orderType === 'active-orders' && (
                <Card>
                    <CardContent className="pt-6 max-h-96 overflow-y-auto">
                       {activeOrders.length > 0 ? (
                        <div className="space-y-2">
                            {activeOrders.map(order => (
                                <div key={order.id} className="flex items-center justify-between p-2 border rounded-md">
                                    <div>
                                        {order.type === 'dine-in' ? (
                                          <>
                                            <p className="font-semibold">Table {order.table}, Seats: {order.seats?.join(', ')}</p>
                                            <p className="text-sm text-muted-foreground">Order #{order.orderNumber}</p>
                                          </>
                                        ) : (
                                          <>
                                            <p className="font-semibold flex items-center gap-2">
                                              <Phone className="h-4 w-4 text-muted-foreground" /> {order.phone_no}
                                            </p>
                                            <p className="text-sm text-muted-foreground flex items-center gap-2">
                                               <Home className="h-4 w-4 text-muted-foreground" /> {order.address}
                                            </p>
                                          </>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <Badge className={`${statusColors[order.status]} text-white`}>
                                          {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                                      </Badge>
                                      <Button size="sm" onClick={() => handleViewTableOrder(order)}>View Order</Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                       ) : (
                        <p className="text-muted-foreground text-center">No active orders.</p>
                       )}
                    </CardContent>
                </Card>
            )}

             {orderType === 'table-view' && (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                  {tableNumbers.map(tableNumber => {
                    const tableOrder = activeOrders.find(o => o.type === 'dine-in' && o.table === tableNumber);
                    return (
                      <TableCard 
                        key={tableNumber}
                        tableNumber={tableNumber}
                        order={tableOrder}
                        onViewOrder={handleViewTableOrder}
                        onGenerateBill={handleGenerateBill}
                        onNewOrder={handleNewOrderFromTable}
                      />
                    );
                  })}
                </div>
            )}

            {orderType === 'delivery' && (
                <Card>
                    <CardContent className="pt-6">
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="phone">Phone Number</Label>
                                <Input id="phone" placeholder="Enter phone number" value={deliveryPhone} onChange={(e) => setDeliveryPhone(e.target.value)} className="text-sm" />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="address">Address</Label>
                                <Textarea id="address" placeholder="Enter delivery address" value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} className="text-sm" />
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}

            {(orderType === 'dine-in' || orderType === 'delivery') && (
              <div className="flex-1 flex flex-col min-h-0 space-y-4">
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="flex-1">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                          placeholder="Search for an item..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="pl-10 w-full"
                      />
                    </div>
                  </div>
                  {isMobile ? (
                    <div className="flex-1">
                      <Select value={activeCategory} onValueChange={setActiveCategory}>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select category..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="All">All Categories</SelectItem>
                          {menuCategories.map((category) => (
                            <SelectItem key={category} value={category}>{category}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ) : (
                  <div className="flex items-center gap-2 overflow-x-auto pb-2">
                    <Button
                      variant={activeCategory === 'All' ? 'default' : 'outline'}
                      onClick={() => setActiveCategory('All')}
                      className="rounded-full flex-shrink-0"
                    >
                      All
                    </Button>
                    {menuCategories.map((category) => (
                      <Button
                        key={category}
                        variant={activeCategory === category ? 'default' : 'outline'}
                        onClick={() => setActiveCategory(category)}
                        className="rounded-full flex-shrink-0"
                      >
                        {category}
                      </Button>
                    ))}
                  </div>
                  )}
                </div>
                
                <div className="flex-grow overflow-auto border rounded-lg">
                  {loading ? (
                     <div className="p-4 space-y-4">
                        {Array.from({ length: 10 }).map((_, i) => (
                            <div key={i} className="flex items-center space-x-4">
                                <Skeleton className="h-5 flex-grow" />
                                <Skeleton className="h-5 w-20" />
                            </div>
                        ))}
                    </div>
                  ) : (
                     <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="px-0 sm:px-4">Item</TableHead>
                            <TableHead className="px-2 py-3 sm:px-4 w-[100px]">Category</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {paginatedItems.map((item) => (
                            <TableRow key={item.name} onClick={() => setPortionSelectionItem(item)} className="cursor-pointer">
                              <TableCell className="font-medium px-0 sm:px-4">{item.name}</TableCell>
                              <TableCell className="px-2 py-3 sm:px-4">{item.category}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                  )}
                </div>
                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-4 pt-2">
                    <Button
                      variant="outline"
                      onClick={() => handlePageChange(currentPage - 1)}
                      disabled={currentPage === 1}
                    >
                      <ChevronLeft className="mr-2 h-4 w-4" /> Previous
                    </Button>
                    <span className="text-sm font-medium">
                      Page {currentPage} of {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      onClick={() => handlePageChange(currentPage + 1)}
                      disabled={currentPage === totalPages}
                    >
                      Next <ChevronRight className="ml-2 h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
          </PageLayout>
          {isMobile && currentOrder && currentOrder.items.length > 0 && (
            <Sheet open={isOrderSheetOpen} onOpenChange={setIsOrderSheetOpen}>
              <SheetTrigger asChild>
                  <div className="fixed bottom-0 left-0 right-0 bg-primary text-primary-foreground p-4 flex justify-between items-center shadow-lg cursor-pointer lg:hidden">
                      <div className="flex items-center gap-3">
                        <ShoppingBag />
                        <span className="font-bold">{orderItems.length} {orderItems.length === 1 ? 'item' : 'items'}</span>
                      </div>
                      <span className="text-xl font-bold">Rs.{totalWithTax.toFixed(2)}</span>
                  </div>
              </SheetTrigger>
              <SheetContent side="bottom" className="h-[90vh] p-0 flex flex-col">
                  <SheetHeader className="p-0">
                    <SheetTitle className="sr-only">Current Order</SheetTitle>
                  </SheetHeader>
                  <CurrentOrderContent />
              </SheetContent>
            </Sheet>
          )}
      </main>
      
      <aside className="w-full lg:w-[380px] bg-card border-l flex-col hidden lg:flex">
        <CurrentOrderContent />
      </aside>
      
    </div>
  );
}

    