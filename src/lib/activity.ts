import { z } from "zod";

/** What a page sends about one visit. Nothing here says who the visitor is. */
export const activitySchema = z.object({
  path: z.string().max(200).regex(/^\/[a-z0-9\-/]*$/),
  device: z.enum(["phone", "laptop"]),
  view: z.boolean(),
  reached: z.array(z.number().int().min(1).max(10)).max(10),
  clicks: z.array(z.object({
    // Only the kind of address our own page script builds, e.g. "#main>section:nth-of-type(2)>a:nth-of-type(1)".
    t: z.string().min(1).max(400).regex(/^(body|#[A-Za-z][\w-]*)(>[a-z][a-z0-9]*:nth-of-type\(\d{1,3}\))*$/),
    x: z.number().int().min(0).max(19),
    y: z.number().int().min(0).max(19),
  })).max(60),
});
export type Activity = z.infer<typeof activitySchema>;
