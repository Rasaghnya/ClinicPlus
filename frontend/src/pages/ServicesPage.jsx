import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { api } from '../services/api';
import { getServiceImage } from '../services/media';
import { SafeImage } from '../components/SafeImage';
import { StatusText } from '../components/StatusText';
import { AlertBanner, EmptyState, LoadingRows } from '../components/Feedback';
import { usePolling } from '../hooks/usePolling';

export function ServicesPage() {
  const [services, setServices] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadServices = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await api.listServices();
      setServices(Array.isArray(data) ? data : []);
      setError('');
    } catch (err) {
      if (!silent) setError(err.message || 'Could not load services.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadServices(false);
  }, [loadServices]);

  usePolling(() => loadServices(true), 5000, true);

  const categories = useMemo(() => {
    const set = new Set(services.map((s) => s.category));
    return ['ALL', ...Array.from(set)];
  }, [services]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter((s) => {
      const matchesCat = category === 'ALL' || s.category === category;
      const matchesSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [services, category, search]);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F2744] sm:text-3xl">
            Service directory
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Inspect live wait times, operating hours, and choose between booking ahead or taking a walk-in token.
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by service name or code…"
            className="lq-input pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#E2E8F0]/60 p-1">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                category === cat
                  ? 'bg-white text-[#0F2744] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F2744]'
              }`}
            >
              {cat === 'ALL' ? 'All services' : cat}
            </button>
          ))}
        </div>
      </div>

      {error ? <AlertBanner type="error" message={error} onDismiss={() => setError('')} /> : null}

      {loading ? (
        <LoadingRows count={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No matching services"
          description="Try clearing your search or selecting another category."
          action={
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategory('ALL');
              }}
              className="lq-btn-secondary px-4 py-2 text-sm"
            >
              Reset filters
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {filtered.map((svc) => (
            <article key={svc.id} className="lq-panel flex flex-col overflow-hidden">
              <div className="h-44 w-full bg-[#F1F5F9]">
                <SafeImage
                  src={getServiceImage(svc.image_key)}
                  alt={svc.name}
                  fallbackLabel={svc.code}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col justify-between p-6">
                <div>
                  <div className="flex items-center justify-between gap-4 text-xs text-[#64748B]">
                    <span>{svc.category} · {svc.code} · {svc.location_desk || 'Main desk'}</span>
                    <StatusText status={svc.queue_is_paused ? 'PAUSED' : 'OPEN'} className="text-xs" />
                  </div>
                  <h2 className="mt-2 font-display text-xl font-semibold text-[#0F2744]">
                    {svc.name}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#475569]">{svc.description}</p>
                </div>

                <div className="mt-6 grid grid-cols-3 gap-4 border-t border-[#E2E8F0] pt-4 text-xs">
                  <div>
                    <div className="text-[#64748B]">Avg. duration</div>
                    <div className="mt-0.5 font-mono-data text-sm font-semibold text-[#0F172A]">
                      {svc.avg_duration_minutes} min
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">Waiting now</div>
                    <div className="mt-0.5 font-mono-data text-sm font-semibold text-[#0F172A]">
                      {svc.waiting_count}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">Est. wait</div>
                    <div className="mt-0.5 font-mono-data text-sm font-semibold text-[#0F172A]">
                      {svc.estimated_wait_minutes} min
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <Link
                    to={`/appointments/book?service=${svc.id}`}
                    className="lq-btn-primary px-4 py-2 text-sm whitespace-nowrap"
                  >
                    Book Appointment
                  </Link>
                  <Link
                    to={`/walk-in?service=${svc.id}`}
                    className="lq-btn-secondary px-4 py-2 text-sm whitespace-nowrap"
                  >
                    Walk-in Token
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
