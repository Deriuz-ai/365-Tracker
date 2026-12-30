import { useEffect, useRef, useState } from 'react';
import {
  SquaresFour, ListChecks, Barbell, Gift, ChartLineUp, GearSix, CalendarBlank,
  Plus, CaretRight, Lightning, Fire, Clock, DotsThree, Check, Play, Pause, Stop,
  X, PencilSimple, Trash, ArrowUp, ArrowDown, Trophy, Bell, SignOut, SignIn,
  Target, BookOpen, Heart, User, CheckCircle, CloudCheck, WifiSlash, Flag,
  Hourglass, ArrowCounterClockwise, CaretDown, SlidersHorizontal, Sparkle, List,
  CalendarDots, ArrowRight, Info, Stack
} from '@phosphor-icons/react';

export const icons = {
  today: SquaresFour, tasks: ListChecks, gym: Barbell, rewards: Gift, progress: ChartLineUp,
  settings: GearSix, calendar: CalendarBlank, plus: Plus, right: CaretRight, xp: Lightning,
  fire: Fire, clock: Clock, more: DotsThree, check: Check, play: Play, pause: Pause,
  stop: Stop, close: X, edit: PencilSimple, trash: Trash, up: ArrowUp, down: ArrowDown,
  trophy: Trophy, bell: Bell, logout: SignOut, login: SignIn, target: Target, book: BookOpen,
  heart: Heart, user: User, complete: CheckCircle, cloud: CloudCheck, offline: WifiSlash,
  flag: Flag, hourglass: Hourglass, reset: ArrowCounterClockwise, chevron: CaretDown,
  sliders: SlidersHorizontal, sparkle: Sparkle, list: List, dates: CalendarDots,
  arrow: ArrowRight, info: Info, stack: Stack
};
export function Icon({ name, size = 20, weight = 'regular', className = '' }) {
  const Component = icons[name] || Target;
  return <Component size={size} weight={weight} className={className} aria-hidden="true" />;
}
export function BrandMark({ small = false }) {
  return <svg className={small ? 'brand-mark small' : 'brand-mark'} viewBox="0 0 40 40" aria-hidden="true">
    <defs><linearGradient id={small ? 'brandSilverSmall' : 'brandSilver'} x1="0" y1="0" x2="1" y2="1">
      <stop stopColor="#fff"/><stop offset=".5" stopColor="#bfc3c9"/><stop offset="1" stopColor="#686d76"/>
    </linearGradient></defs>
    <path d="M20 2 36 11v18L20 38 4 29V11L20 2Zm0 4.5L8 13.3v13.4l12 6.8 12-6.8V13.3L20 6.5Z" fill={`url(#${small ? 'brandSilverSmall' : 'brandSilver'})`} fillRule="evenodd"/>
    <path d="m12 24.5 0-9 4-2.3 8 9.1v-8.8l4-2.3v13l-4 2.3-8-9v4.7Z" fill="#e8eaed"/>
  </svg>;
}
export const categoryIcon = category => ({ Focus: 'target', Health: 'heart', Gym: 'gym', Personal: 'sparkle', Study: 'book' }[category] || 'stack');
export function Button({ icon, children, variant = 'secondary', className = '', ...props }) {
  return <button className={`button ${variant} ${className}`} {...props}>{icon && <Icon name={icon} size={18} weight="bold" />}{children}</button>;
}
export function IconButton({ icon, label, ...props }) {
  return <button className="icon-button" type="button" aria-label={label} title={label} {...props}><Icon name={icon} size={20}/></button>;
}
export function Modal({ title, subtitle, onClose, children, wide = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);
  return <dialog ref={ref} className={`modal ${wide ? 'wide' : ''}`} onCancel={e => { e.preventDefault(); onClose(); }}
    onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="modal-inner">
      <div className="modal-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><IconButton icon="close" label="Close" onClick={onClose}/></div>
      {children}
    </div>
  </dialog>;
}
export function Field({ label, children, hint }) {
  return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}
export function Empty({ icon = 'list', title, children, action }) {
  return <div className="empty"><span className="empty-icon"><Icon name={icon} size={26}/></span><h3>{title}</h3><p>{children}</p>{action}</div>;
}
export function Menu({ items }) {
  const ref = useRef(null);
  useEffect(() => {
    const close = e => { if (ref.current && !ref.current.contains(e.target)) ref.current.open = false; };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);
  return <details className="menu" ref={ref}>
    <summary aria-label="More actions" title="More actions"><Icon name="more" size={22} weight="bold"/></summary>
    <div className="menu-pop">{items.filter(Boolean).map(({ label, icon, action, danger, disabled }) =>
      <button key={label} disabled={disabled} className={danger ? 'danger-text' : ''} onClick={() => { ref.current.open = false; action(); }}><Icon name={icon} size={16}/>{label}</button>)}</div>
  </details>;
}
export function Segments({ items, value, onChange }) {
  return <div className="segments">{items.map(item => <button key={item} className={value === item ? 'selected' : ''} onClick={() => onChange(item)}>{item}</button>)}</div>;
}
export function TaskRow({ entry, onExecute, onToggle, onEdit, onDelete, onMove, canUp, canDown }) {
  return <div className={`task-row ${entry.done ? 'is-done' : ''}`}>
    <button className="task-icon" onClick={onExecute} aria-label={`Open ${entry.name}`}><Icon name={categoryIcon(entry.category)} size={21}/></button>
    <button className="task-info" onClick={onExecute}>
      <span className="task-name">{entry.name}</span>
      <span className="task-meta"><span className={`priority-dot ${entry.priority?.toLowerCase()}`}/>{entry.priority}
        <span className="meta-sep">·</span>{entry.category}
        {entry.time && <><span className="meta-sep">·</span><Icon name="clock" size={13}/>{formatTime(entry.time)}</>}
      </span>
    </button>
    <span className="xp-chip"><Icon name="xp" size={15} weight="fill"/> {entry.xp} XP</span>
    {onToggle && <button className={`complete-button ${entry.done ? 'checked' : ''}`} onClick={entry.mode === 'check' ? onToggle : onExecute}
      aria-label={entry.mode === 'check' ? `${entry.done ? 'Undo' : 'Complete'} ${entry.name}` : `Execute ${entry.name}`}>
      <Icon name={entry.done ? 'check' : entry.mode === 'check' ? 'check' : 'play'} size={17} weight="bold"/>
    </button>}
    {onEdit && <Menu items={[
      { label: 'Edit', icon: 'edit', action: onEdit },
      onMove && { label: 'Move up', icon: 'up', action: () => onMove(-1), disabled: !canUp },
      onMove && { label: 'Move down', icon: 'down', action: () => onMove(1), disabled: !canDown },
      onDelete && { label: 'Delete', icon: 'trash', action: onDelete, danger: true }
    ]}/>}
  </div>;
}
export function formatTime(time) {
  if (!time) return '';
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
export function durationText(ms) {
  const seconds = Math.floor(Math.max(0, ms) / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}
