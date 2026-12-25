/** Text as it was typed: an empty line starts a new paragraph. */
export const Paragraphs = ({ text }: { text: string }) => text.trim().split(/\n\s*\n/).map((t, i) => <p key={i} className="para">{t}</p>);
