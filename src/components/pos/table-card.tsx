
'use client';

import * as React from 'react';
import type { Order } from '@/lib/data';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { Separator } from '../ui/separator';

interface TableCardProps {
  tableNumber: number;
  orders: Order[];
  onViewOrder: (order: Order) => void;
  onGenerateBill: (order: Order) => void;
  onNewOrder: (tableNumber: number) => void;
}

const statusStyles: Record<Order['status'], { border: string; bg: string; text: string }> = {
  received: { border: 'border-blue-500', bg: 'bg-blue-500/10', text: 'text-blue-600 dark:text-blue-400' },
  preparing: { border: 'border-yellow-500', bg: 'bg-yellow-500/10', text: 'text-yellow-600 dark:text-yellow-400' },
  ready: { border: 'border-green-500', bg: 'bg-green-500/10', text: 'text-green-600 dark:text-green-400' },
  completed: { border: 'border-gray-500', bg: 'bg-gray-500/10', text: 'text-gray-600 dark:text-gray-400' },
};

const getHighestPriorityStatus = (orders: Order[]) => {
    if (!orders || orders.length === 0) return null;
    const priority: Order['status'][] = ['ready', 'preparing', 'received'];
    for (const p of priority) {
        const order = orders.find(o => o.status === p);
        if (order) return order.status;
    }
    return orders[0].status;
}


export function TableCard({ tableNumber, orders, onViewOrder, onGenerateBill, onNewOrder }: TableCardProps) {
  const [time, setTime] = React.useState('');

  const latestOrder = orders.length > 0 ? orders.sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0] : null;

  React.useEffect(() => {
    if (!latestOrder?.timestamp) return;
    const update = () => setTime(formatDistanceToNow(new Date(latestOrder.timestamp), { addSuffix: true }));
    update();
    const timer = setInterval(update, 10000);
    return () => clearInterval(timer);
  }, [latestOrder?.timestamp]);

  const overallStatus = getHighestPriorityStatus(orders);
  const statusStyle = overallStatus ? statusStyles[overallStatus] : null;

  const totalGuests = orders.reduce((acc, order) => {
    const orderGuests = order.items.reduce((itemAcc, item) => {
      if (item.seats) {
        item.seats.forEach(seat => {
          if (!itemAcc.includes(seat)) {
            itemAcc.push(seat);
          }
        });
      }
      return itemAcc;
    }, [] as number[]);

    orderGuests.forEach(guest => {
        if(!acc.includes(guest)) {
            acc.push(guest)
        }
    })

    return acc;
  }, [] as number[]).length;
  
  return (
    <Card className={cn(
      "flex flex-col justify-between",
      orders.length > 0 ? `${statusStyle?.border} border-t-4` : 'border-dashed'
    )}>
      <CardHeader>
        <CardTitle className={cn(
          "flex justify-between items-center font-headline",
           orders.length > 0 ? statusStyle?.text : 'text-muted-foreground'
        )}>
          <span>Table {tableNumber}</span>
          {overallStatus && <Badge variant="outline">{overallStatus}</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-grow">
        {orders.length > 0 ? (
          <div className="text-sm space-y-1">
             <p className="font-semibold">{orders.length} Active Order{orders.length > 1 ? 's' : ''}</p>
             <p className="text-xs text-muted-foreground">{totalGuests} Guest{totalGuests > 1 ? 's' : ''}</p>
             <p className="text-xs text-muted-foreground">Last updated {time}</p>
          </div>
        ) : (
          <div className="flex items-center justify-center h-full">
            <p className="text-muted-foreground text-lg">Free</p>
          </div>
        )}
      </CardContent>
      <CardFooter className="flex flex-col gap-2">
        {orders.length > 0 ? (
          <Popover>
            <PopoverTrigger asChild>
              <Button className="w-full" variant="outline">View Orders</Button>
            </PopoverTrigger>
            <PopoverContent className="w-64 p-2">
                <div className="space-y-2">
                    {orders.map(order => {
                      const seats = order.items?.find(i => i.seats)?.seats || [];
                      return (
                        <div key={order.id}>
                            <div className="flex justify-between items-center">
                                <p className="font-semibold text-sm">Order #{order.orderNumber}</p>
                                <Badge variant="secondary" className="text-xs">{order.status}</Badge>
                            </div>
                            {seats.length > 0 && <p className="text-xs text-muted-foreground">Seats: {seats.join(', ')}</p>}
                            <p className="text-sm font-medium">Rs.{order.total?.toFixed(2)}</p>
                            <div className="flex gap-2 mt-2">
                               <Button size="sm" variant="outline" className="w-full h-8" onClick={() => onViewOrder(order)}>View</Button>
                               {order.status === 'ready' && (
                                 <Button size="sm" className="w-full h-8" onClick={() => onGenerateBill(order)}>Bill</Button>
                               )}
                            </div>
                        </div>
                      )
                    })}
                </div>
            </PopoverContent>
          </Popover>

        ) : (
            <Button
                className="w-full"
                variant="default"
                onClick={() => onNewOrder(tableNumber)}
            >
              Create Order
            </Button>
        )}
      </CardFooter>
    </Card>
  );
}
