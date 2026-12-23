import { useEffect, useRef, useState } from 'react';

// Плавное появление при прокрутке + (по желанию) 3D-наклон за курсором
export default function Reveal({ as: Tag = 'div', className = '', delay = 0, tilt = false, style, children, ...rest }) {
  const ref = useRef(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShow(true); io.disconnect(); } }, { threshold: 0.12 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  const move = (ev) => {
    const el = ref.current, b = el.getBoundingClientRect();
    const x = (ev.clientX - b.left) / b.width - 0.5, y = (ev.clientY - b.top) / b.height - 0.5;
    el.style.transition = 'transform .12s';
    el.style.transform = `perspective(700px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg) translateY(-6px)`;
  };
  const leave = () => { ref.current.style.transition = ''; ref.current.style.transform = ''; };

  return (
    <Tag ref={ref} className={`rv ${show ? 'show' : ''} ${className}`} style={{ transitionDelay: `${delay}ms`, ...style }}
      onMouseMove={tilt ? move : undefined} onMouseLeave={tilt ? leave : undefined} {...rest}>
      {children}
    </Tag>
  );
}
