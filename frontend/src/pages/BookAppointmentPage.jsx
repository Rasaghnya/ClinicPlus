import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarDays, CheckCircle2 } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatShortDate, formatTime, todayIsoDate } from '../services/media';
import { AlertBanner, LoadingRows } from '../components/Feedback';

export function BookAppointmentPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialServiceId = searchParams.get('service') || '';

  const [services, setServices] = useState([]);
  const [serviceId, setServiceId] = useState(initialServiceId);
  const [date, setDate] = useState(todayIsoDate());
  const [slots, setSlots] = useState([]);
  const [slotMessage, setSlotMessage] = useState('');
  const [selectedSlot, setSelectedSlot] = useState('');
  const [notes, setNotes] = useState('');
  const [loadingServices, setLoadingServices] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await api.listServices();
        if (!active) return;
        setServices(data);
        if (!serviceId && data.length > 0) {
          setServiceId(String(data[0].id));
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load services.');
      } finally {
        if (active) setLoadingServices(false);
      }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!serviceId || !date) return undefined;
    let active = true;
    setLoadingSlots(true);
    setSelectedSlot('');
    setSlotMessage('');
    setError('');
    (async () => {
      try {
        const resp = await api.getServiceSlots(serviceId, date);
        if (!active) return;
        setSlots(resp.slots || []);
        setSlotMessage(resp.message || '');
      } catch (err) {
        if (active) setError(err.message || 'Could not load available slots.');
      } finally {
        if (active) setLoadingSlots(false);
      }
    })();
    return () => { active = false; };
  }, [serviceId, date]);

  const activeService = services.find((s) => String(s.id) === String(serviceId));

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('/login', { state: { from: `/appointments/book?service=${serviceId}` } });
      return;
    }
    if (!selectedSlot) {
      setError('Please select an available time slot.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const created = await api.createAppointment({
        service_id: Number(serviceId),
        appointment_date: date,
        start_time: selectedSlot,
        notes: notes.trim(),
      });
      setConfirmed(created);
    } catch (err) {
      setError(err.message || 'Could not confirm appointment.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmed) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="lq-panel p-8">
          <div className="flex items-center gap-3 text-[#15803D]">
            <CheckCircle2 className="h-6 w-6" strokeWidth={1.75} />
            <h1 className="font-display text-2xl font-bold text-[#0F2744]">Appointment confirmed</h1>
          </div>
          <p className="mt-2 text-sm text-[#475569]">
            A confirmation has been saved to your notifications. Check in on the day of your visit to receive a priority queue token.
          </p>

          <dl className="mt-6 grid grid-cols-1 gap-4 border-y border-[#E2E8F0] py-5 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-[#64748B]">Appointment ID</dt>
              <dd className="mt-1 font-mono-data font-semibold text-[#0F2744]">{confirmed.appointment_code}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#64748B]">Service</dt>
              <dd className="mt-1 font-medium text-[#0F172A]">{confirmed.service_name}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#64748B]">Date</dt>
              <dd className="mt-1 font-medium text-[#0F172A]">{formatShortDate(confirmed.appointment_date)}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#64748B]">Time slot</dt>
              <dd className="mt-1 font-mono-data font-medium text-[#0F172A]">
                {formatTime(confirmed.start_time)} – {formatTime(confirmed.end_time)}
              </dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/dashboard" className="lq-btn-primary px-5 py-2.5 text-sm">
              Go to Dashboard
            </Link>
            <Link to="/history" className="lq-btn-secondary px-5 py-2.5 text-sm">
              View Appointment History
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F2744] sm:text-3xl">
          Book an appointment
        </h1>
        <p className="mt-1 text-sm text-[#475569]">
          Select a service, choose an open date, and reserve an available time slot. Capacity is validated live on our server.
        </p>
      </div>

      {!user ? (
        <AlertBanner
          type="warning"
          message="You can browse open slots now. Sign in or create a visitor account to confirm your reservation."
        />
      ) : null}

      {error ? <AlertBanner type="error" message={error} onDismiss={() => setError('')} /> : null}

      {loadingServices ? (
        <LoadingRows count={4} />
      ) : (
        <form onSubmit={handleConfirm} className="lq-panel p-6 sm:p-8 space-y-8">
          {/* Step 1 & 2 */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <label htmlFor="appt-service" className="block text-sm font-semibold text-[#0F2744]">
                1. Service
              </label>
              <select
                id="appt-service"
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="lq-input mt-2"
                required
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
              {activeService ? (
                <p className="mt-2 text-xs text-[#64748B]">
                  {activeService.slot_duration_minutes} min slot · Max {activeService.max_appointments_per_slot} per slot · {activeService.location_desk || 'Main desk'}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="appt-date" className="block text-sm font-semibold text-[#0F2744]">
                2. Preferred date
              </label>
              <input
                id="appt-date"
                type="date"
                min={todayIsoDate()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="lq-input mt-2"
                required
              />
            </div>
          </div>

          {/* Step 3: Available slots */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#0F2744]">3. Available time slots</span>
              <span className="text-xs text-[#64748B]">{formatShortDate(date)}</span>
            </div>

            {loadingSlots ? (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-14 animate-pulse rounded-lg bg-[#E2E8F0]/60" />
                ))}
              </div>
            ) : slotMessage ? (
              <div className="mt-4 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-5 text-sm text-[#475569] flex items-center gap-3">
                <CalendarDays className="h-5 w-5 text-[#64748B] shrink-0" />
                <span>{slotMessage}</span>
              </div>
            ) : slots.length === 0 ? (
              <div className="mt-4 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-5 text-sm text-[#475569]">
                No slots are configured for this date.
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {slots.map((slot) => {
                  const isSelected = selectedSlot === slot.start_time;
                  return (
                    <button
                      key={slot.start_time}
                      type="button"
                      disabled={!slot.is_available}
                      onClick={() => setSelectedSlot(slot.start_time)}
                      className={`rounded-lg border px-3 py-3 text-left transition-colors ${
                        isSelected
                          ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#0F2744]'
                          : slot.is_available
                          ? 'border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#0F2744]'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#94A3B8] cursor-not-allowed'
                      }`}
                    >
                      <div className="font-mono-data text-sm font-semibold">
                        {formatTime(slot.start_time)}
                      </div>
                      <div className="mt-0.5 text-[11px]">
                        {slot.is_past
                          ? 'Passed'
                          : slot.remaining === 0
                          ? 'Full'
                          : `${slot.remaining} of ${slot.capacity} left`}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Step 4: Optional Notes */}
          <div>
            <label htmlFor="appt-notes" className="block text-sm font-semibold text-[#0F2744]">
              4. Visit notes (optional)
            </label>
            <textarea
              id="appt-notes"
              rows={3}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Briefly mention documents or questions for your visit…"
              className="lq-input mt-2"
            />
          </div>

          <div className="flex flex-col items-start justify-between gap-4 border-t border-[#E2E8F0] pt-6 sm:flex-row sm:items-center">
            <div className="text-sm text-[#475569]">
              {selectedSlot ? (
                <span>
                  Selected: <strong className="text-[#0F2744]">{activeService?.name}</strong> on{' '}
                  <strong className="text-[#0F2744]">{formatShortDate(date)}</strong> at{' '}
                  <strong className="font-mono-data text-[#0F2744]">{formatTime(selectedSlot)}</strong>
                </span>
              ) : (
                <span>Choose an available slot above to continue.</span>
              )}
            </div>
            <button
              type="submit"
              disabled={submitting || (!selectedSlot && Boolean(user))}
              className="lq-btn-primary px-6 py-2.5 text-sm whitespace-nowrap"
            >
              {!user ? 'Sign In to Confirm' : submitting ? 'Confirming…' : 'Confirm Appointment'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
