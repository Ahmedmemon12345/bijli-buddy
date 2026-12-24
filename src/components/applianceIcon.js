import { AirVent, Droplets, Fan, Heater, Laptop, Lightbulb, Microwave, Plug, Refrigerator, Shirt, Tv, WashingMachine } from 'lucide-react';

const MATCH = [
  [/pankh|fan/i, Fan], [/fridge|freezer/i, Refrigerator], [/\bac\b|cooler/i, AirVent], [/led|bulb|light|batti/i, Lightbulb],
  [/motor|pump|pani/i, Droplets], [/istri|iron/i, Shirt], [/wash/i, WashingMachine], [/\btv\b|\bled tv/i, Tv],
  [/geyser|heater/i, Heater], [/oven|microwave/i, Microwave], [/laptop|computer|\bpc\b/i, Laptop],
];
export const applianceIcon = (name) => MATCH.find(([re]) => re.test(name))?.[1] ?? Plug;
