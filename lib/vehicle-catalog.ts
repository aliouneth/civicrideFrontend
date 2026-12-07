// Curated list of vehicle makes and models commonly used by US agencies,
// including wheelchair-accessible conversion brands. This is intentionally a
// short, human-maintained list: the vehicle forms always offer an "Other"
// option so anything missing can still be typed by hand.
export interface VehicleMake {
  name: string;
  models: string[];
}

export const VEHICLE_MAKES: VehicleMake[] = [
  { name: "Acura", models: ["Integra", "MDX", "RDX", "TLX"] },
  { name: "AMS Vans", models: ["Edge", "Legend"] },
  { name: "Audi", models: ["A4", "A6", "e-tron", "Q5", "Q7", "Q8"] },
  { name: "BMW", models: ["3 Series", "5 Series", "X1", "X3", "X5", "X7"] },
  { name: "BraunAbility", models: ["Entervan", "MXV", "Rear-Entry", "Traverse"] },
  { name: "Buick", models: ["Enclave", "Encore", "Envision"] },
  { name: "Cadillac", models: ["CT5", "Escalade", "XT5", "XT6"] },
  {
    name: "Chevrolet",
    models: [
      "Bolt EUV",
      "Colorado",
      "Equinox",
      "Express",
      "Impala",
      "Malibu",
      "Silverado 1500",
      "Suburban",
      "Tahoe",
      "Traverse",
      "Trax",
    ],
  },
  { name: "Chrysler", models: ["300", "Pacifica", "Voyager"] },
  { name: "Dodge", models: ["Challenger", "Charger", "Durango", "Grand Caravan", "Journey"] },
  {
    name: "Ford",
    models: [
      "Bronco",
      "E-Transit",
      "Edge",
      "Escape",
      "Expedition",
      "Explorer",
      "F-150",
      "Fusion",
      "Maverick",
      "Ranger",
      "Transit",
      "Transit Connect",
    ],
  },
  { name: "Freedom Motors", models: ["Mazda5", "Sienna", "Traverse"] },
  { name: "Genesis", models: ["G70", "G80", "GV70", "GV80"] },
  { name: "GMC", models: ["Acadia", "Canyon", "Savana", "Sierra 1500", "Terrain", "Yukon"] },
  {
    name: "Honda",
    models: ["Accord", "Civic", "CR-V", "HR-V", "Odyssey", "Passport", "Pilot", "Ridgeline"],
  },
  {
    name: "Hyundai",
    models: [
      "Elantra",
      "Ioniq 5",
      "Kona",
      "Palisade",
      "Santa Cruz",
      "Santa Fe",
      "Sonata",
      "Tucson",
    ],
  },
  { name: "Infiniti", models: ["QX50", "QX55", "QX60", "QX80"] },
  { name: "Jeep", models: ["Cherokee", "Compass", "Gladiator", "Grand Cherokee", "Renegade", "Wagoneer"] },
  {
    name: "Kia",
    models: [
      "Carnival",
      "Forte",
      "K5",
      "Niro",
      "Seltos",
      "Sorento",
      "Soul",
      "Sportage",
      "Telluride",
    ],
  },
  { name: "Land Rover", models: ["Defender", "Discovery", "Range Rover"] },
  { name: "Lexus", models: ["ES", "GX", "LS", "NX", "RX", "TX"] },
  { name: "Lincoln", models: ["Aviator", "Corsair", "Nautilus", "Navigator"] },
  { name: "Mazda", models: ["CX-30", "CX-5", "CX-50", "CX-90", "Mazda3"] },
  { name: "Mercedes-Benz", models: ["E-Class", "GLC", "GLE", "Metris", "Sprinter"] },
  { name: "Mercury", models: ["Grand Marquis", "Mountaineer", "Sable"] },
  { name: "Mini", models: ["Clubman", "Cooper", "Countryman"] },
  { name: "Mitsubishi", models: ["Eclipse Cross", "Outlander", "Outlander Sport"] },
  {
    name: "Nissan",
    models: [
      "Altima",
      "Frontier",
      "Kicks",
      "Leaf",
      "Murano",
      "Pathfinder",
      "Rogue",
      "Sentra",
      "Versa",
    ],
  },
  { name: "Pontiac", models: ["Grand Prix", "Montana", "Vibe"] },
  { name: "Ram", models: ["1500", "2500", "ProMaster", "ProMaster City"] },
  { name: "Rivian", models: ["R1S", "R1T"] },
  { name: "Subaru", models: ["Ascent", "Crosstrek", "Forester", "Impreza", "Legacy", "Outback"] },
  { name: "Tesla", models: ["Model 3", "Model S", "Model X", "Model Y"] },
  {
    name: "Toyota",
    models: [
      "4Runner",
      "Camry",
      "Corolla",
      "Highlander",
      "Land Cruiser",
      "Prius",
      "RAV4",
      "Sienna",
      "Tacoma",
      "Tundra",
    ],
  },
  { name: "Volkswagen", models: ["Atlas", "Golf", "ID.4", "Jetta", "Passat", "Taos", "Tiguan"] },
  { name: "Volvo", models: ["S60", "V60", "XC40", "XC60", "XC90"] },
  {
    name: "VMI",
    models: ["Honda Odyssey Conversion", "Northstar", "Sienna Conversion", "Summit"],
  },
];

export const OTHER_MAKE_VALUE = "__other__";

export function findVehicleMake(name: string | null | undefined): VehicleMake | undefined {
  if (!name) return undefined;
  const needle = name.trim().toLowerCase();
  return VEHICLE_MAKES.find((make) => make.name.toLowerCase() === needle);
}

export function findVehicleModel(
  makeName: string | null | undefined,
  modelName: string | null | undefined,
): string | undefined {
  const make = findVehicleMake(makeName);
  if (!make || !modelName) return undefined;
  const needle = modelName.trim().toLowerCase();
  return make.models.find((model) => model.toLowerCase() === needle);
}
