import { MapPin, MessageCircle } from 'lucide-react'

import type { Member } from '../lib/api'
import { Link } from '../lib/router'
import { Avatar } from './Avatar'
import { ButtonLink } from './Button'

/** Directory card for a real member account: face, name, headline, interests, Message and View profile. */
export function MemberCard({ member, shared = [], badge }: { member: Member; shared?: string[]; badge?: string }) {
  const sharedKeys = new Set(shared.map((s) => s.toLowerCase()))
  const interests = [...member.interests].sort((a, b) => Number(sharedKeys.has(b.toLowerCase())) - Number(sharedKeys.has(a.toLowerCase())))
  return (
    <article className="card flex flex-col items-center p-5 text-center transition-shadow hover:shadow-card animate-fade-up">
      <Link to={`/members/${encodeURIComponent(member.id)}`} className="rounded-full" aria-label={`${member.name}, view profile`}>
        <Avatar name={member.name} size={88} online={member.online} />
      </Link>
      <h2 className="mt-3.5 text-[17px] font-bold text-ink">
        <Link to={`/members/${encodeURIComponent(member.id)}`} className="rounded hover:underline">
          {member.name}
        </Link>
      </h2>
      {member.headline && <p className="mt-1 text-[14px] leading-snug text-ink-2">{member.headline}</p>}
      {member.location && (
        <p className="mt-1 flex items-center gap-1 text-[13.5px] text-ink-3">
          <MapPin size={13} aria-hidden /> {member.location}
        </p>
      )}
      {badge && <p className="mt-2 rounded-full bg-select px-2.5 py-0.5 text-[12px] font-bold text-select-ink">{badge}</p>}
      {interests.length > 0 && (
        <ul className="mt-3 flex flex-wrap justify-center gap-1.5" aria-label="Interests">
          {interests.slice(0, 4).map((i) => (
            <li key={i}>
              <span className={sharedKeys.has(i.toLowerCase()) ? 'chip text-[12px]' : 'chip chip-soft text-[12px]'}>{i}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto flex w-full flex-wrap justify-center gap-2 pt-5">
        {!member.isSelf && (
          <ButtonLink to={`/messages/${encodeURIComponent(member.id)}`} size="sm" variant="primary" icon={<MessageCircle size={15} aria-hidden />}>
            Message
          </ButtonLink>
        )}
        <ButtonLink
          to={member.isSelf ? '/account' : `/members/${encodeURIComponent(member.id)}`}
          size="sm"
          variant={member.isSelf ? 'primary' : 'outline'}
        >
          {member.isSelf ? 'Edit profile' : 'View profile'}
        </ButtonLink>
      </div>
    </article>
  )
}
