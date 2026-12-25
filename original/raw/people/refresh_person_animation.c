#include "../original.h"

// 004d3ea0
/* Set the animation that fits a person's state, speed, cargo and flight. */

uint32_t refresh_person_animation(T_person *person)

{
  int iVar1;
  short index_obj_indexes_table;

  iVar1 = 1;
  index_obj_indexes_table = -1;
  if ((person->flags2 & 0x80000) == 0) {
    switch(person->state) {
    case 1:
    case 3:
    case 0xc:
    case 0x13:
    case 0x19:
    case 0x1d:
    case 0x27:
    case 0x2c:
      iVar1 = 0;
      break;
    case 0xb:
    case 0xe:
      iVar1 = 3;
      break;
    case 0xf:
      index_obj_indexes_table = 2;
      break;
    case 0x10:
      index_obj_indexes_table = 3;
      break;
    case 0x18:
      iVar1 = 0xc;
      break;
    case 0x1a:
    case 0x1f:
    case 0x28:
      iVar1 = 0x19;
    }
    if ((iVar1 == 1) && (person->speed == 0)) {
      iVar1 = 0;
    }
  }
  else {
    iVar1 = 0xc;
    if ((person->flags4 & 0x400) == 0) {
      iVar1 = 2;
      person->flags2 = person->flags2 & 0xffff7fff;
    }
  }
  if (((person_types[person->model].flags & 2) != 0) && (person->cargo != 0)) {
    if (iVar1 == 0) {
      iVar1 = 4;
    }
    else if (iVar1 == 1) {
      iVar1 = 5;
    }
  }
  if ((index_obj_indexes_table != -1) ||
     (index_obj_indexes_table = person_animation_rows[iVar1 * 9 + (uint)person->model],
     index_obj_indexes_table != -1)) {
    set_person_animation(person,index_obj_indexes_table);
  }
  return;
}
