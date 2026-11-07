const COUNTRIES = [
  ["+351", "Portugal (+351)"],
  ["+55", "Brasil (+55)"],
  ["+34", "Espanha (+34)"],
  ["+33", "França (+33)"],
  ["+44", "Reino Unido (+44)"],
  ["+49", "Alemanha (+49)"],
  ["+41", "Suíça (+41)"],
  ["+352", "Luxemburgo (+352)"],
  ["+39", "Itália (+39)"],
  ["+1", "EUA / Canadá (+1)"],
  ["+244", "Angola (+244)"],
  ["+258", "Moçambique (+258)"],
  ["+238", "Cabo Verde (+238)"],
  ["+245", "Guiné-Bissau (+245)"],
  ["+239", "São Tomé e Príncipe (+239)"],
] as const;

export function PhoneFields({ required = true }: { required?: boolean }) {
  return (
    <div>
      <label className="label" htmlFor="phone">Telemóvel</label>
      <div className="grid grid-cols-[minmax(0,9.5rem)_1fr] gap-2">
        <select name="countryCode" className="field" defaultValue="+351" aria-label="Indicativo internacional">
          {COUNTRIES.map(([code, label]) => (
            <option key={code} value={code}>{label}</option>
          ))}
        </select>
        <input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder="912 345 678"
          className="field"
          required={required}
        />
      </div>
    </div>
  );
}
