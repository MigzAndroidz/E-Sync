import { EventInput } from '../models';

/** Trims text fields and clamps capacity to a positive integer. */
export function sanitizeEvent(input: EventInput): EventInput {
  return {
    title: input.title.trim(),
    category: input.category.trim(),
    date: input.date.trim(),
    time: input.time.trim(),
    venue: input.venue.trim(),
    capacity: Math.max(1, Math.floor(Number(input.capacity) || 1)),
    description: (input.description || '').trim()
  };
}
