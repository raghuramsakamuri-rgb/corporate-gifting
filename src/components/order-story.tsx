"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";

export interface StoryStep { title: string; text: string; src: string; alt: string }

/** How an order comes together. On wide screens the photo stays put and changes as the
 *  steps scroll past; on phones each step simply carries its own photo. */
export function OrderStory({ steps }: { steps: StoryStep[] }) {
  const [on, setOn] = useState(0);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const items = [...list.current!.querySelectorAll("li")];
    // The current step is the last one whose top has passed the middle of the screen.
    const io = new IntersectionObserver(() => {
      const middle = window.innerHeight / 2;
      setOn(Math.max(0, items.findLastIndex((li) => li.getBoundingClientRect().top < middle)));
    }, { rootMargin: "-50% 0px -50% 0px" });
    items.forEach((li) => io.observe(li));
    return () => io.disconnect();
  }, []);
  return (
    <div className="order-story">
      <div className="order-story__stage" aria-hidden="true">
        {steps.map((s, i) => <img key={s.src} src={s.src} alt="" loading="lazy" data-on={i <= on || undefined} />)}
      </div>
      <ol ref={list} className="order-story__steps">
        {steps.map((s, i) => (
          <li key={s.title} data-n={i} data-on={i === on || undefined}>
            <img src={s.src} alt={s.alt} loading="lazy" />
            <h3>{s.title}</h3>
            <p>{s.text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
