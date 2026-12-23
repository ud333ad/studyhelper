const WORDS = ['Курсовые', 'Рефераты', 'Презентации', 'Доклады', 'Контрольные', 'Индивидуальные проекты', 'Оформление по ГОСТ', 'Антиплагиат'];

export default function Marquee() {
  return (
    <div className="marq">
      <div>{[0, 1].flatMap((k) => WORDS.map((w) => <span key={`${k}-${w}`}>{w}</span>))}</div>
    </div>
  );
}
