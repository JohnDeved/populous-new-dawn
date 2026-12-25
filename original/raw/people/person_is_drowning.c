#include "../original.h"

// 004eeff0
/* Test whether a person on the ground is on water that cannot carry him. */

undefined4 person_is_drowning(T_person *person)

{
  ushort *puVar1;
  char cVar2;
  int iVar3;
  undefined2 local_2;

  if ((((person->flags2 & 2) == 0) && ((movement_types[person->physics].field_0x18 & 2) == 0)) &&
     ((person->flags2 & 0x80000) == 0)) {
    puVar1 = &person->x;
    iVar3 = calc_point_height(*puVar1,person->y);
    if (person->height <= (short)iVar3) {
      cVar2 = terrain_supports_person(puVar1);
      if (cVar2 == '\0') {
        if ((person->flags4 & 0x800000) == 0) {
          return 1;
        }
        if (person->vehicle == 0) {
          local_2 = CONCAT11((char)(person->y >> 8),(char)(*puVar1 >> 8));
          if ((terrain_categories
               [(&game_state.cells[0].category)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 4] & 0xf
               ].kind & 0x3c) == 0) {
            return 1;
          }
          if ((person->flags4 & 0x1000000) == 0) {
            return 1;
          }
        }
      }
      else {
        person->flags4 = person->flags4 & 0xfeffffff;
      }
    }
  }
  return 0;
}
