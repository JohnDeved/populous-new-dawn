#include "../original.h"

// 004f3b20
/* Parked vehicle next to own territory */

uint is_vehicle_at_home(T_tribe *tribe,T_object *object)

{
  char cVar1;
  char cVar2;
  char cVar3;
  uint uVar4;
  ushort local_4;
  undefined2 local_2;

  cVar3 = vehicle_boardable(object);
  if (cVar3 == '\0') {
    return 0;
  }
  local_4 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
  if ((unit_type_array_vehicle[object->model].flags & 1) != 0) {
    uVar4 = (local_4 & 0xfe) * 2 | local_4 & 0xfe00;
    if ((terrain_categories[(&game_state.cells[0].category)[uVar4 * 4] & 0xf].kind & 0x3e) != 0) {
      return 0;
    }
    if (((&game_state.cells[0].flags)[uVar4] & 0x206) != 0) {
      return 0;
    }
  }
  PART(local_2,0,1) = (char)local_4;
  cVar2 = (char)local_2;
  PART(local_2,0,1) = (char)local_2 + '\x02';
  PART(local_2,1,1) = (char)(local_4 >> 8);
  cVar3 = PART(local_2,1,1);
  uVar4 = 1 << (tribe->index + 4U & 0x1f);
  if ((uVar4 & (&game_state.cells[0].territory)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 4]) != 0
     ) {
    return 1;
  }
  PART(local_2,1,1) = PART(local_2,1,1) + '\x02';
  if ((uVar4 & (&game_state.cells[0].territory)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 4]) != 0
     ) {
    return 1;
  }
  local_2 = CONCAT11(PART(local_2,1,1),cVar2);
  if ((uVar4 & (&game_state.cells[0].territory)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 4]) != 0
     ) {
    return 1;
  }
  cVar1 = cVar2 + -2;
  local_2 = CONCAT11(PART(local_2,1,1),cVar1);
  if ((uVar4 & (&game_state.cells[0].territory)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 4]) != 0
     ) {
    return 1;
  }
  local_2 = CONCAT11(cVar3,cVar1);
  if ((uVar4 & (&game_state.cells[0].territory)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 4]) != 0
     ) {
    return 1;
  }
  cVar3 = cVar3 + -2;
  local_2 = CONCAT11(cVar3,cVar1);
  if ((uVar4 & (&game_state.cells[0].territory)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 4]) != 0
     ) {
    return 1;
  }
  local_2 = CONCAT11(cVar3,cVar2);
  if ((uVar4 & (&game_state.cells[0].territory)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 4]) != 0
     ) {
    return 1;
  }
  local_2 = CONCAT11(cVar3,cVar2 + '\x02');
  return 1 - (((&game_state.cells[0].territory)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 4] &
              uVar4) == 0);
}
