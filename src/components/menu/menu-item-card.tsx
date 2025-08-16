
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
import { Separator } from '../ui/separator';

export interface Portion {
    id: number;
    name: string;
    price: number;
}

export interface GroupedMenuItem {
    name: string;
    category: string;
    portions: Portion[];
}

interface MenuItemCardProps {
    item: GroupedMenuItem;
    onUpdate: () => void;
}

export function MenuItemCard({ item, onUpdate }: MenuItemCardProps) {
    const isMobile = useIsMobile();
    const { toast } = useToast();
    const [isEditing, setIsEditing] = React.useState(false);
    const [editedData, setEditedData] = React.useState<GroupedMenuItem>(item);

    const handleEditClick = () => {
        setIsEditing(true);
        setEditedData(JSON.parse(JSON.stringify(item))); // Deep copy
    };

    const handleCancelEdit = () => {
        setIsEditing(false);
    };

    const handleSaveEdit = async () => {
        try {
            // This logic might need to be more sophisticated if you allow adding/removing portions
            // For now, it updates all existing portions
            const updatePromises = editedData.portions.map(portion => {
                if (!editedData.name || !portion.price || !editedData.category) {
                    throw new Error('Name, price, and category cannot be empty.');
                }
                return updateMenuItem(portion.id, {
                    name: editedData.name,
                    price: Number(portion.price),
                    category: editedData.category,
                    portion: portion.name,
                });
            });

            await Promise.all(updatePromises);
            
            toast({ title: 'Success', description: 'Menu item updated successfully.' });
            setIsEditing(false);
            onUpdate();
        } catch (error: any) {
            toast({
                variant: 'destructive',
                title: 'Error',
                description: error.message || 'Failed to update menu item.',
            });
        }
    };

    const handleDelete = async () => {
        try {
            const deletePromises = item.portions.map(p => deleteMenuItem(p.id));
            await Promise.all(deletePromises);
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

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>, field: 'name' | 'category') => {
        setEditedData(prev => ({ ...prev, [field]: e.target.value }));
    };

    const handleSelectChange = (value: string, field: 'category') => {
        setEditedData(prev => ({ ...prev, [field]: value }));
    };

    const handlePortionInputChange = (e: React.ChangeEvent<HTMLInputElement>, index: number, field: keyof Portion) => {
        setEditedData(prev => {
            const newPortions = [...prev.portions];
            (newPortions[index] as any)[field] = e.target.value;
            return { ...prev, portions: newPortions };
        });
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
                    {editedData.portions.map((portion, index) => (
                        <div key={portion.id} className="flex gap-2 items-center">
                            <Input
                                value={portion.name}
                                onChange={(e) => handlePortionInputChange(e, index, 'name')}
                                placeholder="Portion Name"
                                className="w-1/2"
                            />
                            <Input
                                type="number"
                                value={portion.price}
                                onChange={(e) => handlePortionInputChange(e, index, 'price')}
                                placeholder="Price"
                                className="w-1/2 font-semibold text-primary"
                            />
                        </div>
                    ))}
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
                <CardTitle>{item.name}</CardTitle>
                <Badge variant="outline" className="text-xs w-fit">{item.category}</Badge>
            </CardHeader>
            <CardContent>
                <div className="space-y-2">
                    {item.portions.map((portion, index) => (
                        <React.Fragment key={portion.id}>
                            <div className="flex justify-between items-center">
                                <p>{portion.name}</p>
                                <p className="font-semibold text-primary">Rs.{portion.price.toFixed(2)}</p>
                            </div>
                            {index < item.portions.length - 1 && <Separator />}
                        </React.Fragment>
                    ))}
                </div>
            </CardContent>
            <CardFooter className="flex justify-end p-2 pt-0">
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
                                    This action cannot be undone. This will permanently delete all portions of this menu item.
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
                                This action cannot be undone. This will permanently delete all portions of this menu item.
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
