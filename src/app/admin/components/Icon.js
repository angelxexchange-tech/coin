'use client';
import {
  ArrowDown, ArrowLeft, ArrowLeftRight, ArrowRight, ArrowUp, Activity, Ban, Bell, Calendar, ChartColumn, ChartLine, Check,
  ChevronDown, ChevronLeft, ChevronRight, ChevronUp, ChevronsUpDown, Circle, CircleAlert, CircleArrowDown, CircleArrowUp,
  CircleCheck, CircleX, ClipboardCheck, ClipboardList, Clock, Coins, Copy, Download, ExternalLink, Eye, EyeOff, FileSpreadsheet,
  Fingerprint, Gift, Hand, History, Hourglass, IdCard, Inbox, IndianRupee, Info, KeyRound, Landmark, Laptop, LayoutGrid, Link,
  List, LoaderCircle, Lock, LockOpen, LogOut, Mail, Menu, Minus, Monitor, Pen, Phone, Plug, Plus, Receipt, RefreshCw, Save, Scale,
  Search, Share2, Shield, ShieldUser, Smartphone, SlidersHorizontal, Star, StickyNote, Tag, Trash2, TriangleAlert, Undo2, User,
  UserCheck, UserPlus, UserX, Users, UsersRound, Volume2, Wallet, X, Zap,
} from 'lucide-react';
import styles from '../admin.module.css';

const ICONS = {
  'arrow-circle-down': CircleArrowDown, 'arrow-circle-up': CircleArrowUp, 'arrow-down': ArrowDown, 'arrow-left': ArrowLeft,
  'arrow-right': ArrowRight, 'arrow-up': ArrowUp, 'balance-scale': Scale, ban: Ban, bars: Menu, bell: Bell, bolt: Zap,
  'calendar-alt': Calendar, 'chart-bar': ChartColumn, 'chart-line': ChartLine, check: Check, 'check-circle': CircleCheck,
  'chevron-down': ChevronDown, 'chevron-left': ChevronLeft, 'chevron-right': ChevronRight, 'chevron-up': ChevronUp,
  circle: Circle, 'circle-notch': LoaderCircle, 'clipboard-check': ClipboardCheck, 'clipboard-list': ClipboardList, clock: Clock,
  coins: Coins, copy: Copy, desktop: Monitor, download: Download, envelope: Mail, 'exchange-alt': ArrowLeftRight,
  'exclamation-circle': CircleAlert, 'exclamation-triangle': TriangleAlert, 'external-link-alt': ExternalLink, eye: Eye,
  'eye-slash': EyeOff, 'file-csv': FileSpreadsheet, fingerprint: Fingerprint, gift: Gift, 'hand-paper': Hand, history: History,
  'hourglass-half': Hourglass, 'id-card': IdCard, inbox: Inbox, 'indian-rupee-sign': IndianRupee, 'info-circle': Info, key: KeyRound,
  laptop: Laptop, link: Link, list: List, 'list-ul': List, lock: Lock, minus: Minus, 'mobile-alt': Smartphone, pen: Pen, phone: Phone,
  plug: Plug, plus: Plus, receipt: Receipt, save: Save, search: Search, 'share-alt': Share2, 'shield-alt': Shield, 'sign-out-alt': LogOut,
  'sliders-h': SlidersHorizontal, sort: ChevronsUpDown, 'sort-down': ChevronDown, 'sort-up': ChevronUp, spinner: LoaderCircle, star: Star,
  'sticky-note': StickyNote, stream: Activity, 'sync-alt': RefreshCw, 'th-large': LayoutGrid, times: X, 'times-circle': CircleX,
  trash: Trash2, 'trash-alt': Trash2, undo: Undo2, university: Landmark, unlock: LockOpen, user: User, 'user-check': UserCheck,
  'user-clock': Clock, 'user-friends': UsersRound, 'user-plus': UserPlus, 'user-shield': ShieldUser, 'user-slash': UserX,
  'user-tag': Tag, users: Users, 'volume-up': Volume2, wallet: Wallet,
};

// Admin panel icons (lucide), sized by the surrounding font-size like text.
//   spin: rotate it (the "spinner" icon always does)
export default function Icon({ name, spin = false, className = '', style, ...rest }) {
  const Svg = ICONS[name];
  if (!Svg) return null;
  return (
    <Svg
      size="1em"
      data-icon={name}
      className={`${spin || name === 'spinner' ? styles.iconSpin : ''} ${className}`.trim() || undefined}
      fill={name === 'circle' ? 'currentColor' : 'none'}
      style={{ verticalAlign: '-0.125em', flexShrink: 0, ...style }}
      {...rest}
    />
  );
}
