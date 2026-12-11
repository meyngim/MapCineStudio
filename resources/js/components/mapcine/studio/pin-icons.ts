import {
    Anchor, BedDouble, Briefcase, Building, Bus, Camera, Castle, Coffee, Factory, Flag, GraduationCap, Heart, Hospital, House, Info,
    Landmark, MapPin, Mountain, Plane, ShoppingBag, Star, TrainFront, TreePalm, Trees, TriangleAlert, Users, Utensils,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { CustomPin } from '@/types/project';

// The icon for every pin type in data/story-styles.ts pinLibrary (Lucide, ISC licence).
export const pinIcons: Record<CustomPin['type'], LucideIcon> = {
    company: Building, project: Briefcase, factory: Factory, port: Anchor, place: MapPin,
    airport: Plane, hotel: BedDouble, food: Utensils, coffee: Coffee, camera: Camera, mountain: Mountain, beach: TreePalm,
    tree: Trees, landmark: Castle, museum: Landmark, school: GraduationCap, hospital: Hospital, shop: ShoppingBag, home: House,
    star: Star, heart: Heart, flag: Flag, info: Info, warning: TriangleAlert, people: Users, train: TrainFront, bus: Bus,
};
