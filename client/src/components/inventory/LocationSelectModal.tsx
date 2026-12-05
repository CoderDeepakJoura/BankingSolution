import React, { useState } from "react";
import Select from "react-select";
import { MapPin } from "lucide-react";

interface LocOption { value: number; label: string; }

interface Props {
  isOpen: boolean;
  locations: LocOption[];
  title?: string;
  onConfirm: (locationId: number) => void;
  onCancel: () => void;
}

const SEL = {
  control: (b: any, s: any) => ({
    ...b, minHeight: "44px", borderWidth: "2px",
    borderColor: s.isFocused ? "#6366f1" : "#e5e7eb",
    borderRadius: "0.5rem",
    boxShadow: s.isFocused ? "0 0 0 2px rgba(99,102,241,0.2)" : "none",
    cursor: "pointer",
  }),
};

const LocationSelectModal: React.FC<Props> = ({ isOpen, locations, title = "Select Location", onConfirm, onCancel }) => {
  const [selected, setSelected] = useState<LocOption | null>(null);

  if (!isOpen) return null;

  const handleConfirm = () => {
    if (!selected) return;
    onConfirm(selected.value);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 p-6 w-full max-w-md mx-4">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-lg flex items-center justify-center">
            <MapPin className="text-white w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-800">{title}</h3>
            <p className="text-sm text-gray-500">Select the inventory location to proceed</p>
          </div>
        </div>

        <div className="mb-6">
          <label className="block text-sm font-semibold text-gray-700 mb-2">Location <span className="text-red-500">*</span></label>
          <Select
            options={locations}
            value={selected}
            onChange={o => setSelected(o)}
            placeholder="Choose location..."
            styles={SEL}
            autoFocus
          />
        </div>

        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-semibold transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={!selected}
            className="flex-1 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-lg font-semibold hover:from-indigo-700 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
};

export default LocationSelectModal;
