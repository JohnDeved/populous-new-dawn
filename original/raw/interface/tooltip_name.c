#include "tooltips.h"

// What worship at a stone head or Vault gives. `trigger` is the object that waits for it
SMALL int shrine_name(const T_object *shrine)
{
  const T_object *trigger = (T_object *)vault_trigger(shrine);
  if (!trigger) return 0;
  switch (shrine->field_0x8b) {
  case 1: return 0x37b;
  case 2: return 0x37c;
  case 3: return 0x37d;
  }
  int kind = PART(*trigger, 0x68, 1), flags = PART(*trigger, 0x6d, 1);
  if (kind == 3) return 0x379;
  if (kind == 5) return 0x383;
  return flags & 0x20 ? 0x382 : flags & 0x10 ? 0x381 : 0x378;
}

// 004f0f90
/* Text number of an object's name, and whether it needs the tribe's name */
int tooltip_name(T_object *object, byte *with_tribe)
{
  int own, foreign;
  *with_tribe = 0;
  switch (object->class) {
  case 1:
    own = PART(person_types[object->model], 0, 2);
    foreign = PART(person_types[object->model], 2, 2);
    break;
  case 2:
    if (object->model == 0x12) return shrine_name(object);
    own = unit_type_array_building[object->model].own_tooltip;
    foreign = unit_type_array_building[object->model].foreign_tooltip;
    break;
  case 4:
    return PART(unit_type_array_vehicle[object->model], 6, 2);
  case 5:
    return object->model == 9 ? shrine_name(object) : (int16_t)unit_type_array_scenery[object->model].tooltip;
  case 10:
    return object->model == 0x10 ? 0x350 : 0;
  default:
    return 0;
  }
  int network = session_flags & 8;
  if (!foreign || (!network && object->tribe == player_tribe)) return own;
  *with_tribe = 1;
  return network ? foreign + 1 : foreign;
}
