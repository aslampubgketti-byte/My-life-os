import React from 'react';
import {
  Archive,
  BarChart3,
  Bell,
  BookMarked,
  BookOpen,
  Bot,
  Brain,
  CalendarCheck,
  CalendarRange,
  CheckSquare,
  Clapperboard,
  Clock,
  Cloud,
  Dumbbell,
  FolderKanban,
  GitBranch,
  GraduationCap,
  History,
  Home,
  Languages,
  Layers,
  Moon,
  NotebookPen,
  Play,
  Scale,
  Settings,
  Shield,
  Smartphone,
  Target,
  Timer,
  Utensils,
  Wallet,
} from 'lucide-react';
import {NavSection} from '../types';

export type NavGroupId = 'core' | 'learning' | 'health' | 'growth' | 'mind' | 'system';

export interface NavItemMeta {
  id: NavSection;
  icon: React.ComponentType<{className?: string}>;
  group: NavGroupId;
  primaryTab?: boolean;
}

export interface NavGroupMeta {
  id: NavGroupId;
  titleUz: string;
  titleEn: string;
  items: NavItemMeta[];
}

export const NAV_GROUPS: NavGroupMeta[] = [
  {
    id: 'core',
    titleUz: 'Asosiy',
    titleEn: 'Core',
    items: [
      {id: 'dashboard', icon: Home, group: 'core', primaryTab: true},
      {id: 'tasks', icon: CheckSquare, group: 'core', primaryTab: true},
      {id: 'habits', icon: CalendarCheck, group: 'core', primaryTab: true},
      {id: 'focus', icon: Timer, group: 'core'},
      {id: 'review', icon: CalendarRange, group: 'core'},
    ],
  },
  {
    id: 'learning',
    titleUz: 'Taʼlim va bilim',
    titleEn: 'Learning & Media',
    items: [
      {id: 'learning', icon: BookOpen, group: 'learning', primaryTab: true},
      {id: 'ilmAcademy', icon: Layers, group: 'learning'},
      {id: 'englishAcademy', icon: GraduationCap, group: 'learning'},
      {id: 'arabicAcademy', icon: Languages, group: 'learning'},
      {id: 'reading', icon: BookMarked, group: 'learning'},
      {id: 'media', icon: Clapperboard, group: 'learning'},
    ],
  },
  {
    id: 'health',
    titleUz: 'Sogʻlom hayot',
    titleEn: 'Health & Discipline',
    items: [
      {id: 'fitness', icon: Dumbbell, group: 'health'},
      {id: 'nutrition', icon: Utensils, group: 'health'},
      {id: 'qaza', icon: Moon, group: 'health'},
      {id: 'safeMode', icon: Shield, group: 'health'},
      {id: 'wellbeing', icon: Smartphone, group: 'health'},
    ],
  },
  {
    id: 'growth',
    titleUz: 'Reja va rivojlanish',
    titleEn: 'Planning & Growth',
    items: [
      {id: 'goals', icon: Target, group: 'growth'},
      {id: 'projects', icon: FolderKanban, group: 'growth'},
      {id: 'skills', icon: GitBranch, group: 'growth'},
      {id: 'finance', icon: Wallet, group: 'growth'},
      {id: 'timeAudit', icon: Clock, group: 'growth'},
      {id: 'antiProcrastination', icon: Play, group: 'growth'},
    ],
  },
  {
    id: 'mind',
    titleUz: 'Fikrlash va xotira',
    titleEn: 'Mind & Insights',
    items: [
      {id: 'coach', icon: Bot, group: 'mind'},
      {id: 'brain', icon: Brain, group: 'mind'},
      {id: 'journal', icon: NotebookPen, group: 'mind'},
      {id: 'decisions', icon: Scale, group: 'mind'},
      {id: 'archive', icon: Archive, group: 'mind'},
      {id: 'timeline', icon: History, group: 'mind'},
      {id: 'stats', icon: BarChart3, group: 'mind'},
    ],
  },
  {
    id: 'system',
    titleUz: 'Ilova va hisob',
    titleEn: 'System & Account',
    items: [
      {id: 'reminders', icon: Bell, group: 'system'},
      {id: 'account', icon: Cloud, group: 'system'},
      {id: 'settings', icon: Settings, group: 'system'},
    ],
  },
];

export const PRIMARY_TAB_SECTIONS: NavSection[] = ['dashboard', 'tasks', 'habits', 'learning', 'more'];

export function findNavGroupForSection(section: NavSection): NavGroupMeta | undefined {
  return NAV_GROUPS.find((g) => g.items.some((i) => i.id === section));
}
