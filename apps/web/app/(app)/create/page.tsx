import type { Metadata } from "next";
import { IdeaForm } from "@/components/explainers/idea-form";

export const metadata: Metadata = { title: "New video · Yapsplain.ai" };

export default function CreatePage() {
  return (
    <section className="flex max-w-3xl flex-col gap-6">
      <p className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-cool lg:text-xs">Step 1 of 4 · Idea</p>
      <h1 className="font-display text-[clamp(44px,7vw,64px)] uppercase leading-[0.95]">New video</h1>
      <p className="max-w-xl text-base text-muted lg:text-[17px]">
        Type your idea, and brainstorm it with the AI if you like. The AI then writes a 60 to 90 second storyboard: what the narrator says and what appears on screen, scene by scene.
      </p>
      <IdeaForm />
    </section>
  );
}
