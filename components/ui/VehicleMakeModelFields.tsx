"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import {
  OTHER_MAKE_VALUE,
  VEHICLE_MAKES,
  findVehicleMake,
  findVehicleModel,
} from "@/lib/vehicle-catalog";

interface Props {
  defaultMake?: string | null;
  defaultModel?: string | null;
  required?: boolean;
  makeName?: string;
  modelName?: string;
  makeLabel?: string;
  modelLabel?: string;
  makeError?: string;
  modelError?: string;
  makeHint?: string;
  onChange?: (make: string, model: string) => void;
}

/**
 * Make/model pickers backed by the curated catalog. Each field is a dropdown
 * with an "Other" option that swaps in a free-text input, so forms keep
 * submitting plain `vehicle_make` / `vehicle_model` strings either way.
 */
export function VehicleMakeModelFields({
  defaultMake = "",
  defaultModel = "",
  required = false,
  makeName = "vehicle_make",
  modelName = "vehicle_model",
  makeLabel = "Make",
  modelLabel = "Model",
  makeError,
  modelError,
  makeHint,
  onChange,
}: Props) {
  const initialMake = (defaultMake ?? "").trim();
  const initialModel = (defaultModel ?? "").trim();
  const initialMakeEntry = findVehicleMake(initialMake);
  const initialModelEntry = findVehicleModel(initialMake, initialModel);

  const [makeValue, setMakeValue] = useState(initialMakeEntry?.name ?? initialMake);
  const [makeOther, setMakeOther] = useState(initialMake !== "" && !initialMakeEntry);
  const [modelValue, setModelValue] = useState(initialModelEntry ?? initialModel);
  const [modelOther, setModelOther] = useState(
    initialMakeEntry == null || (initialModel !== "" && !initialModelEntry),
  );

  const selectedMake = makeOther ? undefined : findVehicleMake(makeValue);
  const makeIsEmpty = !makeOther && makeValue.trim() === "";

  function emit(make: string, model: string) {
    onChange?.(make, model);
  }

  function chooseMake(value: string) {
    if (value === OTHER_MAKE_VALUE) {
      setMakeOther(true);
      setMakeValue("");
      setModelOther(true);
      setModelValue("");
      emit("", "");
      return;
    }
    setMakeOther(false);
    setMakeValue(value);
    setModelOther(false);
    setModelValue("");
    emit(value, "");
  }

  function typeMake(value: string) {
    setMakeValue(value);
    emit(value, modelValue);
  }

  function chooseModel(value: string) {
    if (value === OTHER_MAKE_VALUE) {
      setModelOther(true);
      setModelValue("");
      emit(makeValue, "");
      return;
    }
    setModelOther(false);
    setModelValue(value);
    emit(makeValue, value);
  }

  function typeModel(value: string) {
    setModelValue(value);
    emit(makeValue, value);
  }

  const showModelText = makeOther || selectedMake == null || modelOther;

  function backToMakeList() {
    setMakeOther(false);
    setMakeValue("");
    setModelOther(false);
    setModelValue("");
    emit("", "");
  }

  function backToModelList() {
    setModelOther(false);
    setModelValue("");
    emit(makeValue, "");
  }

  return (
    <>
      {makeOther ? (
        <div>
          <Input
            name={makeName}
            label={makeLabel}
            value={makeValue}
            onChange={(e) => typeMake(e.target.value)}
            error={makeError}
            hint={makeHint ?? "Type the make as it appears on the registration."}
            required={required}
            autoComplete="off"
          />
          <button
            type="button"
            onClick={backToMakeList}
            className="mt-1 text-sm font-semibold text-brand-700 hover:underline"
          >
            Pick from list instead
          </button>
        </div>
      ) : (
        <Select
          name={makeName}
          label={makeLabel}
          value={makeValue}
          onChange={(e) => chooseMake(e.target.value)}
          error={makeError}
          required={required}
          options={[
            { value: "", label: required ? "Select a make" : "Select a make (optional)" },
            ...VEHICLE_MAKES.map((make) => ({ value: make.name, label: make.name })),
            { value: OTHER_MAKE_VALUE, label: "Other (type manually)" },
          ]}
        />
      )}

      {showModelText ? (
        <div>
          <Input
            name={modelName}
            label={modelLabel}
            value={modelValue}
            onChange={(e) => typeModel(e.target.value)}
            error={modelError}
            hint={makeIsEmpty ? "Select a make first." : undefined}
            required={required && !makeIsEmpty}
            disabled={makeIsEmpty}
            placeholder={makeIsEmpty ? "Select a make first" : undefined}
            autoComplete="off"
          />
          {!makeOther && !makeIsEmpty && (
            <button
              type="button"
              onClick={backToModelList}
              className="mt-1 text-sm font-semibold text-brand-700 hover:underline"
            >
              Pick from list instead
            </button>
          )}
        </div>
      ) : (
        <Select
          name={modelName}
          label={modelLabel}
          value={modelValue}
          onChange={(e) => chooseModel(e.target.value)}
          error={modelError}
          required={required}
          options={[
            { value: "", label: required ? "Select a model" : "Select a model (optional)" },
            ...(selectedMake?.models ?? []).map((model) => ({ value: model, label: model })),
            { value: OTHER_MAKE_VALUE, label: "Other (type manually)" },
          ]}
        />
      )}
    </>
  );
}
