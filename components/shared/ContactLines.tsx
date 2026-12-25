import { isTodo, type Content } from '@/lib/content';

/** Who to call or write to. Real numbers and addresses can be tapped. */
export function ContactLines({ contact: { name, phone, email } }: { contact: Content['contact'] }) {
  return (
    <>
      {name && <div>{name}</div>}
      {phone && <div>{isTodo(phone) ? phone : <a href={`tel:${phone.replace(/[^\d+]/g, '')}`}>{phone}</a>}</div>}
      {email && <div style={{ overflowWrap: 'anywhere' }}>{isTodo(email) ? email : <a href={`mailto:${email}`}>{email}</a>}</div>}
    </>
  );
}
