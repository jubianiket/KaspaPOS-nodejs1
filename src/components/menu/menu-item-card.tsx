
'use client';

import * as React from 'react';
import type { MenuItem } from '@/lib/data';
import { menuCategories } from '@/lib/data';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { MoreHorizontal, Pencil, Save, Trash2, X } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import { updateMenuItem, deleteMenuItem } from '@/lib/actions';
import { useToast } from '@/hooks/use-toast';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Input } from '../ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';

interface MenuItemCardProps {
    item: MenuItem;
    onUpdate: () => void;
}

export function MenuItemCard({ item, onUpdate }: MenuItemCardProps) {
    const isMobile = useIsMobile();
    const { toast } = useToast();
    const [isEditing, setIsEditing] = React.useState(false);
    const [editedData, setEditedData] = React.useState<Partial<MenuItem>>(item);

    const handleEditClick = () => {
        setIsEditing(true);
        setEditedData(item);
    };

    const handleCancelEdit = () => {
        setIsEditing(false);
    };

    const handleSaveEdit = async () => {
        if (!editedData.name || !editedData.price || !editedData.category) {
        toast({
            variant: 'destructive',
            title: 'Validation Error',
            description: 'Name, price, and category cannot be empty.',
        });
        return;
        }

        try {
        await updateMenuItem(item.id, {
            name: editedData.name,
            price: Number(editedData.price),
            category: editedData.category,
            portion: editedData.portion,
        });
        toast({ title: 'Success', description: 'Menu item updated successfully.' });
        setIsEditing(false);
        onUpdate();
        } catch (error) {
        toast({
            variant: 'destructive',
            title: 'Error',
            description: 'Failed to update menu item.',
        });
        }
    };

    const handleDelete = async () => {
        try {
        await deleteMenuItem(item.id);
        toast({ title: 'Success', description: 'Menu item deleted successfully.' });
        onUpdate();
        } catch (error) {
        toast({
            variant: 'destructive',
            title: 'Error',
            description: 'Failed to delete menu item.',
        });
        }
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>, field: keyof MenuItem) => {
        setEditedData(prev => ({ ...prev, [field]: e.target.value }));
    };

    const handleSelectChange = (value: string, field: keyof MenuItem) => {
        setEditedData(prev => ({ ...prev, [field]: value }));
    };

    if (isEditing) {
        return (
            <Card>
                <CardHeader>
                    <Input 
                        value={editedData.name || ''} 
                        onChange={(e) => handleInputChange(e, 'name')} 
                        autoFocus
                        className="text-lg font-bold"
                    />
                     <Select value={editedData.category} onValueChange={(value) => handleSelectChange(value, 'category')}>
                        <SelectTrigger>
                            <SelectValue placeholder="Select..." />
                        </SelectTrigger>
                        <SelectContent>
                            {menuCategories.map((category) => (
                            <SelectItem key={category} value={category}>{category}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </CardHeader>
                <CardContent className="space-y-2">
                    <Input 
                        value={editedData.portion || ''} 
                        onChange={(e) => handleInputChange(e, 'portion')} 
                        placeholder="Portion"
                    />
                    <Input 
                        type="number"
                        value={editedData.price || ''}
                        onChange={(e) => handleInputChange(e, 'price')}
                        placeholder="Price"
                        className="font-semibold text-primary"
                    />
                </CardContent>
                <CardFooter className="flex justify-end gap-2">
                     <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleCancelEdit}>
                        <X className="h-4 w-4" />
                    </Button>
                    <Button variant="default" size="icon" className="h-8 w-8" onClick={handleSaveEdit}>
                        <Save className="h-4 w-4" />
                    </Button>
                </CardFooter>
            </Card>
        );
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex justify-between items-start">
                    <span>{item.name}</span>
                    <Badge variant="outline" className="text-xs">{item.category}</Badge>
                </CardTitle>
                <CardDescription>{item.portion || 'Regular'}</CardDescription>
            </CardHeader>
            <CardContent>
                <p className="text-xl font-bold text-primary">Rs.{item.price.toFixed(2)}</p>
            </CardContent>
            <CardFooter className="flex justify-end">
                {isMobile ? (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreHorizontal className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={handleEditClick}>
                                <Pencil className="mr-2 h-4 w-4" />
                                Edit
                            </DropdownMenuItem>
                            <AlertDialog>
                                <AlertDialogTrigger asChild>
                                    <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="text-destructive focus:text-destructive">
                                        <Trash2 className="mr-2 h-4 w-4" />
                                        Delete
                                    </DropdownMenuItem>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                <AlertDialogHeader>
                                    <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                    This action cannot be undone. This will permanently delete the menu item.
                                    </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">Continue</AlertDialogAction>
                                </AlertDialogFooter>
                                </AlertDialogContent>
                            </AlertDialog>
                        </DropdownMenuContent>
                    </DropdownMenu>
                ) : (
                    <div className="flex justify-center gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleEditClick}>
                            <Pencil className="h-4 w-4" />
                        </Button>
                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive h-8 w-8">
                                <Trash2 className="h-4 w-4" />
                            </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                                <AlertDialogDescription>
                                This action cannot be undone. This will permanently delete the menu item.
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">Continue</AlertDialogAction>
                            </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                    </div>
                )}
            </CardFooter>
        </Card>
    );
}
