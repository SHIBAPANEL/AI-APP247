import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Eye, EyeOff, LockKeyhole, MailCheck, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { accessService, accessMessage } from "@/lib/platform";
import icon from "@/assets/bitkern-icon.png";

const COUNTRY_CODES = ["AD","AE","AF","AG","AI","AL","AM","AO","AQ","AR","AS","AT","AU","AW","AX","AZ","BA","BB","BD","BE","BF","BG","BH","BI","BJ","BL","BM","BN","BO","BQ","BR","BS","BT","BV","BW","BY","BZ","CA","CC","CD","CF","CG","CH","CI","CK","CL","CM","CN","CO","CR","CU","CV","CW","CX","CY","CZ","DE","DJ","DK","DM","DO","DZ","EC","EE","EG","EH","ER","ES","ET","FI","FJ","FK","FO","FR","GA","GB","GD","GE","GF","GG","GH","GI","GL","GM","GN","GP","GQ","GR","GS","GT","GU","GW","GY","HK","HM","HN","HR","HT","HU","ID","IE","IL","IM","IN","IO","IQ","IR","IS","IT","JE","JM","JO","JP","KE","KG","KH","KI","KM","KN","KP","KR","KW","KY","KZ","LA","LB","LC","LI","LK","LR","LS","LT","LU","LV","LY","MA","MC","MD","ME","MF","MG","MH","MK","ML","MM","MN","MO","MP","MQ","MR","MS","MT","MU","MV","MW","MX","MY","MZ","NA","NC","NE","NF","NG","NI","NL","NO","NP","NR","NU","NZ","OM","PA","PE","PF","PG","PH","PK","PL","PM","PN","PR","PS","PT","PW","PY","QA","RE","RO","RS","RU","RW","SA","SB","SC","SD","SE","SG","SH","SI","SJ","SK","SL","SM","SN","SO","SR","SS","ST","SV","SX","SY","SZ","TC","TD","TF","TG","TH","TJ","TK","TL","TM","TN","TO","TR","TT","TV","TW","TZ","UA","UG","UM","US","UY","UZ","VA","VC","VE","VG","VI","VN","VU","WF","WS","YE","YT","ZA","ZM","ZW"];
const countryNames = new Intl.DisplayNames(["en"], { type: "region" });
const COUNTRY_OPTIONS = COUNTRY_CODES.map((code) => ({ code, name: countryNames.of(code) ?? code })).sort((a, b) => a.name.localeCompare(b.name));

export function AccessForm({ mode, refUsername = "" }: { mode: "login" | "register"; refUsername?: string | undefined }) {
  const login = mode === "login";
  const navigate = useNavigate();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState<"none" | "confirm" | "sent">("none");
  const [countrySearch, setCountrySearch] = useState("");
  const [selectedCountry, setSelectedCountry] = useState("");
  const [countryOpen, setCountryOpen] = useState(false);
  const [countryInputEnabled, setCountryInputEnabled] = useState(false);
  const filteredCountries = COUNTRY_OPTIONS.filter((country) =>
    country.name.toLowerCase().includes(countrySearch.toLowerCase()) || country.code.toLowerCase().includes(countrySearch.toLowerCase()),
  ).slice(0, 12);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const email = String(values.get("email") ?? "").trim();
    const password = String(values.get("password") ?? "");
    if (!login && (!selectedCountry || !form.checkValidity())) {
      form.reportValidity();
      setMessage(!selectedCountry ? "Please select a country from the BITKERN list." : "");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const result = login
        ? await accessService.signIn({ email, password })
        : await accessService.signUp({
            name: String(values.get("name") ?? "").trim(),
            username: String(values.get("username") ?? "").trim(),
            email,
            password,
            phone: String(values.get("phone") ?? "").trim(),
            country: selectedCountry,
            referralUsername: String(values.get("referral_username") ?? "").trim(),
          });

      if (result.status === "signed_in") {
        form.reset();
        await navigate({ to: "/console", replace: true });
        return;
      }
      if (result.status === "confirm_email") {
        setDone("confirm");
        form.reset();
        return;
      }
      setMessage(result.status === "unavailable" ? result.message : "We couldn't continue right now. Please try again.");
    } catch {
      setMessage("We couldn't continue right now. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function sendReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("reset_email") ?? "").trim();
    setBusy(true);
    const result = await accessService.requestPasswordReset(email);
    setBusy(false);
    if (result.status === "sent") setDone("sent");
    else setMessage(accessMessage(result));
  }

  return (
    <section className="mx-auto grid max-w-6xl gap-12 px-6 py-16 md:grid-cols-2 md:items-center md:gap-20 md:py-24">
      <div className="space-y-6">
        <img src={icon} width={111} height={125} className="h-14 w-auto" alt="Bitkern" />
        <p className="eyebrow">Bitkern AI / Private access</p>
        <h1 className="text-4xl font-semibold md:text-5xl">{login ? "Welcome back." : "Your next chapter starts here."}</h1>
        <p className="max-w-md text-lg text-muted-foreground">
          {login
            ? "Your staking positions, network insights and community—all in one place."
            : "An invitation-based approach to AI-assisted staking and verifiable blockchain rewards."}
        </p>
        <div className="flex items-center gap-3 border-t pt-6 text-sm text-muted-foreground">
          <ShieldCheck className="h-5 w-5 shrink-0 text-primary" />Never share your seed phrase or private keys.
        </div>
      </div>

      <div className="rounded-lg border bg-card p-6 md:p-9">
        <div className="mb-8 flex items-center justify-between gap-3">
          <h2 className="text-2xl font-semibold">{login ? "Sign in" : "Create your account"}</h2>
          <LockKeyhole className="h-5 w-5 text-primary" />
        </div>

        {done === "confirm" ? (
          <div className="space-y-4">
            <MailCheck className="h-8 w-8 text-primary" />
            <p className="text-sm">Check your inbox and click the confirmation link to finish setting up your account.</p>
            <p className="text-sm text-muted-foreground">Then come back here and sign in.</p>
            <Link to="/login" className="btn-pill inline-flex justify-center">Go to sign in</Link>
          </div>
        ) : done === "sent" ? (
          <div className="space-y-4">
            <MailCheck className="h-8 w-8 text-primary" />
            <p className="text-sm">If that email has an account, a reset link is on its way. Open it to choose a new password.</p>
            <Link to="/login" className="btn-pill inline-flex justify-center">Back to sign in</Link>
          </div>
        ) : (
          <>
            <form onSubmit={submit} autoComplete={login ? "on" : "off"} className="space-y-5">
              {!login && (
                <div className="space-y-2">
                  <Label htmlFor="name">Full name</Label>
                  <Input id="name" name="name" autoComplete="off" required maxLength={120} className="h-11" />
                </div>
              )}
              {!login && (
                <div className="space-y-2">
                  <Label htmlFor="username">Username</Label>
                  <Input
                    id="username"
                    name="username"
                    autoComplete="off"
                    required
                    minLength={3}
                    maxLength={20}
                    pattern="[A-Za-z0-9_]+"
                    title="3-20 characters: letters, numbers and underscore only."
                    className="h-11"
                  />
                  <p className="text-xs text-muted-foreground">
                    People can use your username to refer you to BITKERN AI. Letters, numbers and underscore only.
                  </p>
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="email">Email address</Label>
                <Input id="email" name="email" type="email" autoComplete={login ? "email" : "off"} required maxLength={254} className="h-11" />
              </div>
              {!login && (
                <div className="space-y-2">
                  <Label htmlFor="country-search">Country</Label>
                  <div className="relative">
                    <Input id="country-search" type="search" value={countrySearch} autoComplete="off" data-lpignore="true" data-form-type="other" readOnly={!countryInputEnabled} spellCheck={false} placeholder="Search for your country" className="h-11" role="combobox" aria-expanded={countryOpen} aria-controls="country-options" aria-autocomplete="list" onFocus={() => { setCountryInputEnabled(true); setCountryOpen(true); }} onChange={(event) => { setCountrySearch(event.target.value); setSelectedCountry(""); setCountryOpen(true); }} onBlur={() => window.setTimeout(() => setCountryOpen(false), 120)} />
                    <input type="hidden" name="country" value={selectedCountry} />
                    {countryOpen && (
                      <div id="country-options" role="listbox" className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-md border bg-popover p-1 shadow-lg">
                        {filteredCountries.length ? filteredCountries.map((country) => (
                          <button key={country.code} type="button" role="option" aria-selected={selectedCountry === country.name} className="w-full rounded-sm px-3 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground" onMouseDown={(event) => event.preventDefault()} onClick={() => { setSelectedCountry(country.name); setCountrySearch(country.name); setCountryOpen(false); }}>
                            {country.name}
                          </button>
                        )) : <p className="px-3 py-2 text-sm text-muted-foreground">No matching country found.</p>}
                      </div>
                    )}
                  </div>
                  {!selectedCountry && <p className="text-xs text-muted-foreground">Search and select a country from the list.</p>}
                </div>
              )}
              {!login && (
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone number</Label>
                  <Input id="phone" name="phone" type="tel" autoComplete="off" required maxLength={30} placeholder="+46 70 123 45 67" className="h-11" />
                  <p className="text-xs text-muted-foreground">Use your international phone number, including the country calling code.</p>
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    name="password"
                    type={visible ? "text" : "password"}
                    required
                    minLength={8}
                    autoComplete={login ? "current-password" : "new-password"}
                    className="h-11 pr-12"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-1 top-1"
                    aria-label={visible ? "Hide password" : "Show password"}
                    title={visible ? "Hide password" : "Show password"}
                    onClick={() => setVisible(!visible)}
                  >
                    {visible ? <EyeOff /> : <Eye />}
                  </Button>
                </div>
              </div>

              {!login && (
                <div className="space-y-2">
                  <Label htmlFor="referral_username">Referred by username (optional)</Label>
                  <Input id="referral_username" name="referral_username" defaultValue={refUsername} autoComplete="off" maxLength={20} pattern="[A-Za-z0-9_]{3,20}" title="Enter the referrer username: 3-20 letters, numbers or underscores." placeholder="Enter referrer username" className="h-11" />
                  <p className="text-xs text-muted-foreground">Enter the username of the person who referred you. If you opened an invitation link, this is filled in automatically.</p>
                </div>
              )}
              {!login && (
                <p className="text-xs text-muted-foreground">
                  By continuing, you acknowledge our{" "}
                  <Link to="/terms" className="text-primary underline">Terms</Link> and{" "}
                  <Link to="/privacy" className="text-primary underline">Privacy Policy</Link>.
                </p>
              )}

              <Button className="h-11 w-full" disabled={busy} type="submit">
                {busy ? "Please wait…" : login ? "Sign in" : "Create account"}
                <ArrowRight />
              </Button>
              {message && (
                <p role="status" className="border-l-2 border-warning pl-3 text-sm text-muted-foreground">
                  {message}
                </p>
              )}
            </form>

            {login && (
              <form onSubmit={sendReset} className="mt-6 space-y-3 border-t pt-5">
                <Label htmlFor="reset_email" className="text-xs text-muted-foreground">
                  Forgotten your password?
                </Label>
                <div className="flex gap-2">
                  <Input id="reset_email" name="reset_email" type="email" placeholder="you@example.com" className="h-10" />
                  <Button type="submit" variant="outline" disabled={busy} className="h-10 shrink-0">
                    Send link
                  </Button>
                </div>
              </form>
            )}

            <div className="mt-7 border-t pt-5 text-sm text-muted-foreground">
              {login ? "New to Bitkern? " : "Already have an account? "}
              <Link to={login ? "/register" : "/login"} className="font-medium text-primary">
                {login ? "Create an account" : "Sign in"}
              </Link>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
