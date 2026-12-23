import { BookOpen, FlaskConical, Presentation, FileText, Mic, PenLine, GraduationCap, Send, Sparkles, CircleCheck, ShieldCheck, Clock, CreditCard, Gift, MessageCircle, Star, Moon, Sun, Menu, X, Flame, Calculator, User, Lightbulb } from 'lucide-react';

const MAP = {
  book: BookOpen, flask: FlaskConical, present: Presentation, file: FileText, mic: Mic, pen: PenLine,
  cap: GraduationCap, send: Send, spark: Sparkles, check: CircleCheck, shield: ShieldCheck, clock: Clock,
  card: CreditCard, gift: Gift, chat: MessageCircle, star: Star, moon: Moon, sun: Sun, menu: Menu, x: X,
  flame: Flame, calc: Calculator, user: User, bulb: Lightbulb
};

// Единый набор линейных иконок вместо эмодзи (одинаково выглядят на любых устройствах)
export default function Icon({ name, size = 20, ...props }) {
  const C = MAP[name] || FileText;
  return <C size={size} aria-hidden="true" {...props} />;
}
