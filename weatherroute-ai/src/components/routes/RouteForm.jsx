
import { useEffect, useId, useState } from 'react';
import { ArrowDownUp, Loader2, MapPin, Navigation, Search } from 'lucide-react';

function LocationInput({ label, icon: Icon, value, onChange, error, placeholder }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [options, setOptions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  const query = value.trim();

  useEffect(() => {
    if (query.length < 2) {
      setOptions([]);
      setSearching(false);
      setSearchError('');
      return;
    }

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchError('');

      try {
        const params = new URLSearchParams({
          name: query,
          count: '10',
          language: 'en',
          format: 'json',
          countryCode: 'IN',
        });

        const response = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?${params}`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error('Location search failed.');
        }

        const data = await response.json();

        const results = (data.results || [])
          .filter((place) => place.country_code === 'IN')
          .map((place) => ({
            id: place.id,
            name: place.name,
            admin1: place.admin1 || '',
            country: place.country || 'India',
            display: [
              place.name,
              place.admin1,
              place.country || 'India',
            ].filter(Boolean).join(', '),
          }));

        setOptions(results);
        setActive(0);
      } catch (error) {
        if (error.name !== 'AbortError') {
          setOptions([]);
          setSearchError('Could not load suggestions. Check your internet connection.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearching(false);
        }
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const pick = (place) => {
    onChange(place.display);
    setOpen(false);
    setOptions([]);
  };

  const onKey = (e) => {
    if (e.key === 'Escape') {
      setOpen(false);
      return;
    }

    if (!open || !options.length) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((current) => (current + 1) % options.length);
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((current) =>
        (current - 1 + options.length) % options.length
      );
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      pick(options[active]);
    }
  };

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>

      <div className={`input-wrap ${error ? 'invalid' : ''}`}>
        <Icon size={16} />

        <input
          id={id}
          value={value}
          placeholder={placeholder}
          autoComplete="off"
          role="combobox"
          aria-expanded={open && options.length > 0}
          aria-controls={`${id}-list`}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKey}
        />

        {searching && <Loader2 className="spin" size={16} />}
      </div>

      {open && options.length > 0 && (
        <ul className="suggestions" id={`${id}-list`} role="listbox">
          {options.map((place, i) => (
            <li
              key={place.id}
              role="option"
              aria-selected={i === active}
              className={i === active ? 'active' : ''}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(place);
              }}
            >
              <Search size={13} />
              <span>{place.display}</span>
            </li>
          ))}
        </ul>
      )}

      {open && searching && (
        <small>Searching Indian locations...</small>
      )}

      {open && !searching && query.length >= 2 &&
        options.length === 0 && (
          <small>
            {searchError || 'No matching Indian locations found.'}
          </small>
        )}

      {error && <small className="field-error">{error}</small>}
    </div>
  );
}

export function validate(f) {
  const e = {};

  if (!f.origin.trim()) e.origin = 'Origin is required.';

  if (!f.destination.trim()) {
    e.destination = 'Destination is required.';
  } else if (
    f.origin.trim().toLowerCase() ===
    f.destination.trim().toLowerCase()
  ) {
    e.destination = 'Origin and destination cannot be identical.';
  }

  if (!f.date) e.date = 'Departure date is required.';
  if (!f.time) e.time = 'Departure time is required.';

  const load = Number(f.load);

  if (f.load === '' || !Number.isFinite(load) || load <= 0) {
    e.load = 'Enter a valid positive weight in lbs.';
  }

  return e;
}

export default function RouteForm({ initial, loading, onSubmit, onClear }) {
  const [form, setForm] = useState(() => {
    const [date, time] = initial.departure.split('T');

    return {
      origin: initial.origin,
      destination: initial.destination,
      date,
      time,
      load: String(initial.loadLbs),
    };
  });

  const [errors, setErrors] = useState({});

  const set = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const submit = (e) => {
    e.preventDefault();

    const found = validate(form);
    setErrors(found);

    if (Object.keys(found).length) return;

    onSubmit({
      origin: form.origin.trim(),
      destination: form.destination.trim(),
      departure: `${form.date}T${form.time}`,
      loadLbs: Number(form.load),
    });
  };

  const clear = () => {
    setForm({
      origin: '',
      destination: '',
      date: '',
      time: '',
      load: '',
    });

    setErrors({});
    onClear();
  };

  const simple = (key, label, type, props = {}) => (
    <label className="field">
      <span>{label}</span>

      <div className={`input-wrap ${errors[key] ? 'invalid' : ''}`}>
        <input
          type={type}
          value={form[key]}
          onChange={(e) => set(key)(e.target.value)}
          {...props}
        />
      </div>

      {errors[key] && (
        <small className="field-error">{errors[key]}</small>
      )}
    </label>
  );

  return (
    <form className="route-form" onSubmit={submit} noValidate>
      <LocationInput
        label="Origin location"
        icon={Navigation}
        value={form.origin}
        onChange={set('origin')}
        error={errors.origin}
        placeholder="e.g. Coimbatore, Tamil Nadu"
      />

      <button
        type="button"
        className="swap"
        aria-label="Swap origin and destination"
        onClick={() => {
          setForm((f) => ({
            ...f,
            origin: f.destination,
            destination: f.origin,
          }));
          setErrors({});
        }}
      >
        <ArrowDownUp size={15} /> Swap
      </button>

      <LocationInput
        label="Destination location"
        icon={MapPin}
        value={form.destination}
        onChange={set('destination')}
        error={errors.destination}
        placeholder="e.g. Delhi, India"
      />

      <div className="field-row">
        {simple('date', 'Departure date', 'date')}
        {simple('time', 'Departure time', 'time')}
      </div>

      {simple('load', 'Truck load weight (lbs)', 'number', {
        min: 1,
        placeholder: 'e.g. 35000',
        inputMode: 'numeric',
      })}

      <div className="form-actions">
        <button className="btn primary grow" disabled={loading}>
          {loading
            ? <><Loader2 className="spin" size={16} /> Analyzing…</>
            : 'Plan Routes'}
        </button>

        <button type="button" className="btn" onClick={clear}>
          Clear
        </button>
      </div>
    </form>
  );
}
