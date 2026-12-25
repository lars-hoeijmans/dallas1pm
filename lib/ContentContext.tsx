'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { defaults, type Content } from './content';

const Ctx = createContext<{ content: Content; preview: boolean }>({ content: defaults, preview: false });

export const ContentProvider = ({ content, preview = false, children }: { content: Content; preview?: boolean; children: ReactNode }) => <Ctx.Provider value={{ content, preview }}>{children}</Ctx.Provider>;
export const useContent = () => useContext(Ctx).content;
/** True inside the admin panel's preview, where nothing may be sent. */
export const usePreview = () => useContext(Ctx).preview;
