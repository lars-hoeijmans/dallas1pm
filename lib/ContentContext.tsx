'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { defaults, type Content } from './content';

const Ctx = createContext<{ content: Content; preview: boolean; taken: string[] }>({ content: defaults, preview: false, taken: [] });

const none: string[] = [];
export const ContentProvider = ({ content, preview = false, taken = none, children }: { content: Content; preview?: boolean; taken?: string[]; children: ReactNode }) => <Ctx.Provider value={{ content, preview, taken }}>{children}</Ctx.Provider>;
export const useContent = () => useContext(Ctx).content;
/** True inside the admin panel's preview, where nothing may be sent. */
export const usePreview = () => useContext(Ctx).preview;
/** Days the band already plays, as 2027-06-12. */
export const useTaken = () => useContext(Ctx).taken;
