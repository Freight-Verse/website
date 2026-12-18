// Shared by the page and the Worker, so both check the same things.
export const TYPES = ['General Inquiry', 'Product Demo', 'Partnership'] as const;
export const LIMITS = { name: 100, email: 254, company: 150, message: 5000 } as const;
const EMAIL = /^[^\s@<>()[\]\\,;:"]+@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
export const isEmail = (v: string) => v.length <= LIMITS.email && EMAIL.test(v);
