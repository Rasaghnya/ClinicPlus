import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarCheck, Clock, Ticket } from 'lucide-react';
import { api } from '../services/api';
import { MEDIA_ASSETS, getServiceImage } from '../services/media';
import { SafeImage } from '../components/SafeImage';
import { StatusText } from '../components/StatusText';
import { usePolling } from '../hooks/usePolling';

export function LandingPage() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadServices = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await api.listServices();
      setServices(Array.isArray(data) ? data : []);
      setError('');
    } catch (err) {
      if (!silent) setError(err.message || 'Unable to load services.');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadServices(false);
  }, []);

  usePolling(() => loadServices(true), 5000, true);

  const totalWaiting = services.reduce((sum, s) => sum + (s.waiting_count || 0), 0);
  const openQueues = services.filter((s) => s.is_active && !s.queue_is_paused).length;
  const featured = services.slice(0, 4);

  return (
    <div>
      {/* Hero section: clean 2-column split with single dominant primary CTA */}
      <section className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-10 px-6 py-12 lg:grid-cols-12 lg:py-20">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-sm font-medium text-[#1D4ED8]">
              Live queue &amp; appointment platform
            </p>
            <h1 className="mt-4 font-display text-4xl font-bold leading-[1.12] tracking-tight text-[#0F2744] sm:text-5xl">
              Know your turn before you step into the room
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#475569] sm:text-lg">
              Reserve timed appointments, generate walk-in digital tokens, and follow real-time waiting estimates updated directly from every service desk.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/walk-in"
                className="lq-btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm whitespace-nowrap"
              >
                <span>Generate Walk-in Token</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/appointments/book"
                className="lq-btn-secondary inline-flex items-center gap-2 px-6 py-3 text-sm whitespace-nowrap"
              >
                <span>Book an Appointment</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[280px] overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F1F5F9]">
              <SafeImage
                src={MEDIA_ASSETS.hero}
                alt="Bright modern civic and healthcare service hall reception counters"
                fallbackLabel="LiveQueue Service Centre"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Full-width live summary strip pulled straight from SQLite via Django */}
        <div className="border-t border-[#E2E8F0] bg-[#F7F9FC]">
          <div className="mx-auto grid max-w-7xl grid-cols-1 divide-y divide-[#E2E8F0] px-6 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="py-6 sm:pr-8">
              <div className="text-sm text-[#64748B]">Active services</div>
              <div className="mt-1 font-mono-data text-2xl font-semibold text-[#0F2744]">
                {loading ? '—' : services.length}
              </div>
            </div>
            <div className="py-6 sm:px-8">
              <div className="text-sm text-[#64748B]">Open queues right now</div>
              <div className="mt-1 font-mono-data text-2xl font-semibold text-[#0F2744]">
                {loading ? '—' : openQueues}
              </div>
            </div>
            <div className="py-6 sm:pl-8">
              <div className="text-sm text-[#64748B]">Visitors currently waiting</div>
              <div className="mt-1 font-mono-data text-2xl font-semibold text-[#0F2744]">
                {loading ? '—' : totalWaiting}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Services Directory */}
      <section className="mx-auto max-w-7xl px-6 py-16 lg:py-20">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F2744] sm:text-3xl">
              Current service queues
            </h2>
            <p className="mt-2 text-sm text-[#475569] sm:text-base">
              Live wait estimates refresh every 5 seconds from our backend database. Estimates are approximate.
            </p>
          </div>
          <Link
            to="/services"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:underline underline-offset-4 whitespace-nowrap"
          >
            <span>View all services</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {error ? (
          <div className="mt-6 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#7F1D1D]">
            {error}
          </div>
        ) : null}

        {loading ? (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-64 animate-pulse rounded-xl bg-[#E2E8F0]/60" />
            ))}
          </div>
        ) : featured.length === 0 ? (
          <div className="mt-8 rounded-xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">
            No active services are currently published. Sign in as an administrator to configure services.
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
            {featured.map((service) => (
              <article key={service.id} className="lq-panel overflow-hidden flex flex-col">
                <div className="grid grid-cols-1 sm:grid-cols-12 h-full">
                  <div className="h-48 sm:h-auto sm:col-span-5 bg-[#F1F5F9]">
                    <SafeImage
                      src={getServiceImage(service.image_key)}
                      alt={service.name}
                      fallbackLabel={service.code}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex flex-col justify-between p-6 sm:col-span-7">
                    <div>
                      <div className="flex items-center justify-between gap-3 text-xs text-[#64748B]">
                        <span>{service.category} · {service.code}</span>
                        <StatusText status={service.queue_is_paused ? 'PAUSED' : 'OPEN'} className="text-xs" />
                      </div>
                      <h3 className="mt-2 font-display text-lg font-semibold text-[#0F2744]">
                        {service.name}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#475569] line-clamp-2">
                        {service.description}
                      </p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-[#E2E8F0] flex items-center justify-between gap-4">
                      <div className="text-xs text-[#475569] space-y-0.5">
                        <div>
                          Waiting: <span className="font-mono-data font-semibold text-[#0F172A]">{service.waiting_count}</span>
                        </div>
                        <div>
                          Est. wait: <span className="font-mono-data font-semibold text-[#0F172A]">{service.estimated_wait_minutes} min</span>
                        </div>
                      </div>
                      <Link
                        to={`/appointments/book?service=${service.id}`}
                        className="lq-btn-secondary px-3.5 py-2 text-xs whitespace-nowrap"
                      >
                        Book Slot
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Workflow steps */}
      <section id="how-it-works" className="border-t border-[#E2E8F0] bg-white">
        <div className="mx-auto max-w-7xl px-6 py-16 lg:py-20">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F2744] sm:text-3xl">
            How LiveQueue works
          </h2>
          <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className="border-t border-[#0F2744] pt-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#0F2744]">
                <CalendarCheck className="h-4 w-4 text-[#1D4ED8]" strokeWidth={1.75} />
                <span>01. Choose appointment or walk-in</span>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
                Pick a service and reserve a confirmed time slot within operating hours, or issue an immediate digital walk-in token.
              </p>
            </div>
            <div className="border-t border-[#0F2744] pt-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#0F2744]">
                <Ticket className="h-4 w-4 text-[#1D4ED8]" strokeWidth={1.75} />
                <span>02. Track your live position</span>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
                Watch your queue position, current serving number, and estimated wait update automatically every 5 seconds.
              </p>
            </div>
            <div className="border-t border-[#0F2744] pt-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#0F2744]">
                <Clock className="h-4 w-4 text-[#1D4ED8]" strokeWidth={1.75} />
                <span>03. Arrive when your turn approaches</span>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
                Receive in-app notifications as soon as your token is next in line or called to the counter by desk staff.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
