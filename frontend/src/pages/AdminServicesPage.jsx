import React, { useCallback, useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { api } from '../services/api';
import { StatusText } from '../components/StatusText';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AlertBanner, LoadingRows } from '../components/Feedback';

const DAYS = [
  { day_of_week: 0, day_name: 'Monday' },
  { day_of_week: 1, day_name: 'Tuesday' },
  { day_of_week: 2, day_name: 'Wednesday' },
  { day_of_week: 3, day_name: 'Thursday' },
  { day_of_week: 4, day_name: 'Friday' },
  { day_of_week: 5, day_name: 'Saturday' },
  { day_of_week: 6, day_name: 'Sunday' },
];

function defaultHours() {
  return DAYS.map((d) => ({
    day_of_week: d.day_of_week,
    day_name: d.day_name,
    open_time: '09:00',
    close_time: '17:00',
    is_closed: d.day_of_week === 6,
  }));
}

function emptyForm() {
  return {
    name: '',
    code: '',
    category: 'General',
    description: '',
    location_desk: '',
    avg_duration_minutes: 15,
    slot_duration_minutes: 30,
    max_appointments_per_slot: 2,
    is_active: true,
    operating_hours: defaultHours(),
  };
}

export function AdminServicesPage() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [deactivateTarget, setDeactivateTarget] = useState(null);

  const loadServices = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.listServices({ include_inactive: 'true' });
      setServices(Array.isArray(data) ? data : []);
      setError('');
    } catch (err) {
      setError(err.message || 'Unable to load services.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm());
    setEditorOpen(true);
  };

  const openEdit = (svc) => {
    setEditingId(svc.id);
    const mergedHours = DAYS.map((d) => {
      const found = (svc.operating_hours || []).find((h) => h.day_of_week === d.day_of_week);
      return found
        ? {
            day_of_week: found.day_of_week,
            day_name: d.day_name,
            open_time: String(found.open_time).slice(0, 5),
            close_time: String(found.close_time).slice(0, 5),
            is_closed: Boolean(found.is_closed),
          }
        : {
            day_of_week: d.day_of_week,
            day_name: d.day_name,
            open_time: '09:00',
            close_time: '17:00',
            is_closed: d.day_of_week === 6,
          };
    });

    setForm({
      name: svc.name,
      code: svc.code,
      category: svc.category,
      description: svc.description,
      location_desk: svc.location_desk || '',
      avg_duration_minutes: svc.avg_duration_minutes,
      slot_duration_minutes: svc.slot_duration_minutes,
      max_appointments_per_slot: svc.max_appointments_per_slot,
      is_active: svc.is_active,
      operating_hours: mergedHours,
    });
    setEditorOpen(true);
  };

  const updateHour = (idx, field, value) => {
    setForm((prev) => {
      const next = [...prev.operating_hours];
      next[idx] = { ...next[idx], [field]: value };
      return { ...prev, operating_hours: next };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setFeedback('');
    const payload = {
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      category: form.category.trim(),
      description: form.description.trim(),
      location_desk: form.location_desk.trim(),
      avg_duration_minutes: Number(form.avg_duration_minutes),
      slot_duration_minutes: Number(form.slot_duration_minutes),
      max_appointments_per_slot: Number(form.max_appointments_per_slot),
      is_active: Boolean(form.is_active),
      operating_hours: form.operating_hours.map((h) => ({
        day_of_week: h.day_of_week,
        open_time: h.open_time,
        close_time: h.close_time,
        is_closed: h.is_closed,
      })),
    };
    try {
      if (editingId) {
        await api.updateService(editingId, payload);
        setFeedback(`Updated service "${payload.name}".`);
      } else {
        await api.createService(payload);
        setFeedback(`Created service "${payload.name}".`);
      }
      setEditorOpen(false);
      await loadServices();
    } catch (err) {
      setError(err.message || 'Could not save service.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeactivate = async () => {
    if (!deactivateTarget) return;
    setBusy(true);
    setError('');
    try {
      await api.deactivateService(deactivateTarget.id);
      setFeedback(`Deactivated "${deactivateTarget.name}".`);
      setDeactivateTarget(null);
      await loadServices();
    } catch (err) {
      setError(err.message || 'Could not deactivate service.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F2744] sm:text-3xl">
            Service management
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Create, edit, or deactivate services and configure operating hours, slot lengths, and capacities.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="lq-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Add Service</span>
        </button>
      </div>

      {error ? <AlertBanner type="error" message={error} onDismiss={() => setError('')} /> : null}
      {feedback ? <AlertBanner type="success" message={feedback} onDismiss={() => setFeedback('')} /> : null}

      {loading ? (
        <LoadingRows count={4} />
      ) : (
        <div className="lq-panel overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
              <tr>
                <th className="px-5 py-3">Service</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Avg. Duration</th>
                <th className="px-5 py-3 text-right">Slot Length</th>
                <th className="px-5 py-3 text-right">Capacity / Slot</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {services.map((svc) => (
                <tr key={svc.id} className="hover:bg-[#F8FAFC]">
                  <td className="px-5 py-4">
                    <div className="font-semibold text-[#0F172A]">{svc.name}</div>
                    <div className="text-xs text-[#64748B]">
                      {svc.code} · {svc.category} · {svc.location_desk || 'No desk set'}
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <StatusText status={svc.is_active ? 'ACTIVE' : 'INACTIVE'} className="text-xs" />
                  </td>
                  <td className="px-5 py-4 text-right font-mono-data text-[#334155]">
                    {svc.avg_duration_minutes} min
                  </td>
                  <td className="px-5 py-4 text-right font-mono-data text-[#334155]">
                    {svc.slot_duration_minutes} min
                  </td>
                  <td className="px-5 py-4 text-right font-mono-data text-[#334155]">
                    {svc.max_appointments_per_slot}
                  </td>
                  <td className="px-5 py-4 text-right space-x-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(svc)}
                      className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                    >
                      Edit
                    </button>
                    {svc.is_active ? (
                      <button
                        type="button"
                        onClick={() => setDeactivateTarget(svc)}
                        className="text-xs font-semibold text-[#B91C1C] hover:underline"
                      >
                        Deactivate
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Service Create / Edit Modal */}
      {editorOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#0F172A]/45 p-4 sm:py-10"
          role="dialog"
          aria-modal="true"
        >
          <form onSubmit={handleSave} className="lq-panel w-full max-w-2xl p-6 sm:p-8 shadow-xl space-y-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-xl font-bold text-[#0F2744]">
                {editingId ? 'Edit service' : 'Create new service'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="rounded-md p-1 text-[#64748B] hover:bg-[#F1F5F9]"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#475569]">Service name</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="lq-input mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569]">Token prefix code</label>
                <input
                  type="text"
                  required
                  maxLength={8}
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  placeholder="GEN"
                  className="lq-input mt-1 font-mono-data"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569]">Category</label>
                <input
                  type="text"
                  required
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="lq-input mt-1"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#475569]">Desk / counter location</label>
                <input
                  type="text"
                  value={form.location_desk}
                  onChange={(e) => setForm({ ...form, location_desk: e.target.value })}
                  placeholder="Desk A1 · Ground Floor"
                  className="lq-input mt-1"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#475569]">Description</label>
                <textarea
                  rows={2}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="lq-input mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569]">Avg. service duration (min)</label>
                <input
                  type="number"
                  min={1}
                  max={240}
                  required
                  value={form.avg_duration_minutes}
                  onChange={(e) => setForm({ ...form, avg_duration_minutes: e.target.value })}
                  className="lq-input mt-1 font-mono-data"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569]">Appointment slot duration (min)</label>
                <input
                  type="number"
                  min={5}
                  max={240}
                  required
                  value={form.slot_duration_minutes}
                  onChange={(e) => setForm({ ...form, slot_duration_minutes: e.target.value })}
                  className="lq-input mt-1 font-mono-data"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569]">Max appointments per slot</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  required
                  value={form.max_appointments_per_slot}
                  onChange={(e) => setForm({ ...form, max_appointments_per_slot: e.target.value })}
                  className="lq-input mt-1 font-mono-data"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-sm text-[#0F172A]">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                    className="h-4 w-4 rounded border-[#CBD5E1]"
                  />
                  <span>Active and open for bookings</span>
                </label>
              </div>
            </div>

            <div className="border-t border-[#E2E8F0] pt-5">
              <h3 className="text-sm font-semibold text-[#0F2744]">Operating hours</h3>
              <div className="mt-3 space-y-2">
                {form.operating_hours.map((h, idx) => (
                  <div key={h.day_of_week} className="grid grid-cols-12 items-center gap-2 text-xs">
                    <span className="col-span-3 font-medium text-[#334155]">{h.day_name}</span>
                    <label className="col-span-3 inline-flex items-center gap-1.5 text-[#475569]">
                      <input
                        type="checkbox"
                        checked={h.is_closed}
                        onChange={(e) => updateHour(idx, 'is_closed', e.target.checked)}
                      />
                      <span>Closed</span>
                    </label>
                    <input
                      type="time"
                      disabled={h.is_closed}
                      value={h.open_time}
                      onChange={(e) => updateHour(idx, 'open_time', e.target.value)}
                      className="col-span-3 rounded border border-[#CBD5E1] px-2 py-1 font-mono-data disabled:bg-[#F1F5F9]"
                    />
                    <input
                      type="time"
                      disabled={h.is_closed}
                      value={h.close_time}
                      onChange={(e) => updateHour(idx, 'close_time', e.target.value)}
                      className="col-span-3 rounded border border-[#CBD5E1] px-2 py-1 font-mono-data disabled:bg-[#F1F5F9]"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-[#E2E8F0] pt-5">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="lq-btn-secondary px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button type="submit" disabled={busy} className="lq-btn-primary px-5 py-2 text-sm">
                {busy ? 'Saving…' : editingId ? 'Save Changes' : 'Create Service'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        title="Deactivate service?"
        message={`Deactivating "${deactivateTarget?.name}" hides it from visitors and prevents new bookings while preserving past appointments and tokens.`}
        confirmLabel="Deactivate"
        variant="danger"
        busy={busy}
        onConfirm={handleDeactivate}
        onCancel={() => setDeactivateTarget(null)}
      />
    </div>
  );
}
