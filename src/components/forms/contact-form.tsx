"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { sendContactMessage } from "@/services/commerce";
import { Field, SelectField } from "./field";
import { LuxeButton } from "../shared/luxe-button";

const schema = z.object({
  name: z.string().min(2, "Please tell us your name"),
  email: z.email("Enter a valid email"),
  phone: z.string().regex(/^$|^[6-9]\d{9}$/, "Enter a valid mobile number").optional(),
  topic: z.string().min(1, "Choose a topic"),
  orderNumber: z.string().optional(),
  message: z.string().min(15, "A few more words, please (15+ characters)"),
});
type Values = z.infer<typeof schema>;

export function ContactForm() {
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, formState, reset } = useForm<Values>({ resolver: zodResolver(schema) });
  const onSubmit = async (v: Values) => {
    await sendContactMessage(v);
    setSent(true);
    reset();
    toast.success("Message sent", { description: "We reply within one working day." });
  };
  return (
    <AnimatePresence mode="wait">
      {sent ? (
        <motion.div key="ok" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center bg-paper p-12 text-center">
          <CheckCircle2 className="size-12 stroke-[1.1] text-olive" />
          <p className="mt-5 font-display text-3xl">Thank you</p>
          <p className="mt-2 text-sm text-taupe">Your note is with us. Expect a reply within one working day.</p>
          <LuxeButton variant="outline" className="mt-8" onClick={() => setSent(false)}>Send another message</LuxeButton>
        </motion.div>
      ) : (
        <motion.form key="form" exit={{ opacity: 0 }} onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-5 sm:grid-cols-2">
          <Field label="Name" autoComplete="name" error={formState.errors.name?.message} {...register("name")} />
          <Field label="Email" type="email" autoComplete="email" error={formState.errors.email?.message} {...register("email")} />
          <Field label="Mobile (optional)" inputMode="numeric" maxLength={10} error={formState.errors.phone?.message} {...register("phone")} />
          <SelectField label="Topic" options={["Order & delivery", "Sizing help", "Damaged / wrong item", "Bulk or custom order", "Collaboration", "Something else"]} error={formState.errors.topic?.message} {...register("topic")} />
          <Field containerClassName="sm:col-span-2" label="Order number (optional)" placeholder="VT24180" {...register("orderNumber")} />
          <div className="sm:col-span-2">
            <label htmlFor="msg" className="eyebrow mb-2 block text-[10px] text-ink/70">Message</label>
            <textarea id="msg" rows={5} aria-invalid={!!formState.errors.message} className="w-full border border-ink/15 bg-paper p-4 text-sm outline-none transition-colors focus:border-ink aria-invalid:border-destructive/60" {...register("message")} />
            {formState.errors.message && <p role="alert" className="mt-1.5 text-xs text-destructive">{formState.errors.message.message}</p>}
          </div>
          <LuxeButton type="submit" size="lg" className="sm:col-span-2" disabled={formState.isSubmitting}>
            {formState.isSubmitting ? "Sending…" : "Send message"}
          </LuxeButton>
        </motion.form>
      )}
    </AnimatePresence>
  );
}
