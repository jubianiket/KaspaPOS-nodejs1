
'use client';

import * as React from 'react';
import { createMenuItem, getMenuItems } from '@/lib/actions';
import type { MenuItem } from '@/lib/data';
import { Button } from '@/components/ui/button';
import { PlusCircle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { MenuForm } from '@/components/menu/menu-form';
import { useToast } from '@/hooks/use-toast';
import { PageLayout } from '@/components/layout/page-layout';
import { MenuItemCard, type GroupedMenuItem } from '@/components/menu/menu-item-card';

export function MenuClient({ initialMenuItems }: { initialMenuItems: MenuItem[] }) {
  const [menuItems, setMenuItems] = React.useState<MenuItem[]>(initialMenuItems);
  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const { toast } = useToast();

  const fetchItems = async () => {
    const items = await getMenuItems();
    setMenuItems(items);
  };
  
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

  const handleFormSubmit = async (values: Omit<MenuItem, 'id'>) => {
    try {
      await createMenuItem(values);
      toast({ title: 'Success', description: 'Menu item added successfully.' });
      setIsFormOpen(false);
      fetchItems();
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to add new menu item.',
      });
    }
  };

  return (
    <PageLayout
        title="Menu Management"
        description="Add, edit, or remove menu items."
        actions={(
             <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
              <DialogTrigger asChild>
                <Button onClick={() => setIsFormOpen(true)}>
                  <PlusCircle className="mr-2 h-4 w-4" />
                  Add New Item
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add New Menu Item</DialogTitle>
                </DialogHeader>
                <MenuForm
                  onSubmit={handleFormSubmit}
                  onCancel={() => setIsFormOpen(false)}
                />
              </DialogContent>
            </Dialog>
        )}
    >
      <div className="grid grid-cols-2 gap-4">
        {groupedMenuItems.map((item) => (
          <MenuItemCard 
            key={item.name} 
            item={item} 
            onUpdate={fetchItems}
          />
        ))}
      </div>
    </PageLayout>
  );
}
