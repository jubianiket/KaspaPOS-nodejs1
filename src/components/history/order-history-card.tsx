
'use client';

import * as React from 'react';
import type { Order } from '@/lib/data';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { Separator } from '@/components/ui/separator';

const statusColors: Record<Order['status'], string> = {
  received: 'bg-blue-500',
  preparing: 'bg-yellow-500',
  ready: 'bg-green-500',
  completed: 'bg-gray-500',
  confirmed: 'bg-purple-500',
  unconfirmed: 'bg-gray-400',
};

const statusBorders: Record<Order['status'], string> = {
  received: 'border-blue-500',
  preparing: 'border-yellow-500',
  ready: 'border-green-500',
  completed: 'border-gray-500',
  confirmed: 'border-purple-500',
  unconfirmed: 'border-gray-400',
};


export function OrderHistoryCard({ order }: { order: Order }) {
  const dineInLabel = order.seats
    ? `Dine-In (T${order.table}, S${order.seats.join(', ')})`
    : `Dine-In (T${order.table})`;

  return (
    <Card className={`border-l-4 ${statusBorders[order.status]}`}>
        <CardHeader className="flex flex-row justify-between items-start pb-2">
            <div>
                <CardTitle className="font-headline text-xl">Order #{order.orderNumber}</CardTitle>
                <p className="text-sm text-muted-foreground">{format(new Date(order.timestamp), 'dd MMM yyyy, hh:mm a')}</p>
            </div>
            <Badge className={`${statusColors[order.status]} text-white`}>{order.status}</Badge>
        </CardHeader>
        <CardContent>
            <Separator className="mb-4" />
            <div className="flex justify-between items-center text-sm">
                <div className="text-muted-foreground">Type</div>
                <div className="font-medium">
                    {order.type === 'dine-in' ? dineInLabel : 'Delivery'}
                </div>
            </div>
            <div className="flex justify-between items-center mt-2 text-sm">
                 <div className="text-muted-foreground">Items</div>
                 <div className="font-medium">{order.items.reduce((acc, item) => acc + item.quantity, 0)}</div>
            </div>
             <div className="flex justify-between items-center mt-4 text-lg">
                 <div className="text-muted-foreground font-semibold">Total</div>
                 <div className="font-bold text-primary">Rs.{order.total?.toFixed(2)}</div>
            </div>
        </CardContent>
    </Card>
  );
}
