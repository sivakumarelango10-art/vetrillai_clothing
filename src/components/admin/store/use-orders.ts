"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { listOrdersAction, saveOrderStatusAction } from "@/cms/actions";
import type { Order, OrderStatus } from "@/types";

export function useOrders() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    listOrdersAction()
      .then((res) => {
        if (!live) return;
        if (res.ok) setOrders(res.data);
        else setError(res.error);
      })
      .catch((e) => {
        console.error(e);
        if (live) setError("The orders couldn't be loaded. Reload to try again.");
      });
    return () => {
      live = false;
    };
  }, []);
  const setStatus = async (id: string, status: OrderStatus) => {
    setBusy(true);
    try {
      const res = await saveOrderStatusAction(id, status);
      if (res.ok) {
        setOrders(res.data);
        toast.success("Order status saved");
      } else toast.error(res.error);
    } catch (e) {
      console.error(e);
      toast.error("The server couldn't be reached. The status wasn't changed.");
    } finally {
      setBusy(false);
    }
  };
  return { orders, error, busy, setStatus };
}
