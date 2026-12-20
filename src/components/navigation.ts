import { CalendarClock, CalendarDays, CalendarRange, ListChecks, NotebookPen, Sunrise } from 'lucide-react'

export const primaryViews = {
  today: { label: 'Today', Icon: Sunrise, description: 'Due today and overdue across all folders.' },
  upcoming: { label: 'Upcoming', Icon: CalendarRange, description: 'Scheduled tasks across all folders.' },
  calendar: { label: 'Calendar', Icon: CalendarDays, description: 'Plan tasks across this workspace.' },
  notes: { label: 'Notes', Icon: NotebookPen, description: 'Open a task to read or edit its notes.' },
  tasks: { label: 'Tasks', Icon: ListChecks, description: 'All tasks in this workspace.' },
  events: { label: 'Events', Icon: CalendarClock, description: 'Dated tasks in chronological order.' },
}
