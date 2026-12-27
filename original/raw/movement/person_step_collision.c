#include "../original.h"

// 005178d0
/* Test a step: 0 free, 1 building, 2 blocked, 3 too steep, 4 no footing. */

undefined1 person_step_collision(T_person *person,T_position *point)

{
  T_cell *cell;
  byte bVar1;
  byte bVar2;
  char cVar3;
  undefined1 uVar4;
  uint uVar5;
  int iVar6;
  int iVar7;
  undefined2 local_8;

  uVar4 = 0;
  bVar1 = *(byte *)((int)&point->x + 1);
  bVar2 = *(byte *)((int)&point->y + 1);
  local_8 = CONCAT11(bVar2,bVar1);
  uVar5 = (local_8 & 0xfe) * 2 | local_8 & 0xfe00;
  iVar6 = uVar5 * 4;
  cell = (T_cell *)(&game_state.cells[0].flags + uVar5);
  uVar5 = person->flags4;
  if (((uVar5 & 0x10007) == 0) || ((person->flags2 & 0x20000000) != 0)) {
    if ((*(byte *)((int)&game_state.cells[0].flags + iVar6 + 1) & 2) == 0) {
      if ((cell->flags & 4) != 0) {
        return 2;
      }
      if (person->model == 1) {
        if (((terrain_categories[(&game_state.cells[0].category)[iVar6] & 0xf].kind & 0x3c) != 0) &&
           ((*(byte *)((int)&game_state.cells[0].flags + iVar6 + 3) & 1) == 0)) {
          return 2;
        }
      }
      iVar7 = (uint)bVar1 + (uint)bVar2 * 0x100;
      if ((*(byte *)(game_state.walk_map_pointer + (iVar7 >> 3)) & '\x01' << ((byte)iVar7 & 7)) == 0
         ) {
        return 3;
      }
      if ((uVar5 & 0x800000) == 0) {
        cVar3 = terrain_supports_person(point);
        if (cVar3 == '\0') {
          return 4;
        }
      }
      else if ((uVar5 & 0x1000000) == 0) {
        cVar3 = terrain_supports_person(point);
        if (cVar3 == '\0') {
          return 4;
        }
      }
      else if ((terrain_categories[(&game_state.cells[0].category)[iVar6] & 0xf].kind & 2) != 0) {
        return 4;
      }
    }
    else if ((person->flags2 & 0x20000000) == 0) {
      uVar4 = 1;
    }
  }
  else if ((cell->flags & 4) == 0) {
    iVar7 = (uint)bVar1 + (uint)bVar2 * 0x100;
    if ((*(byte *)(game_state.walk_map_pointer + (iVar7 >> 3)) & '\x01' << ((byte)iVar7 & 7)) == 0)
    {
      return 3;
    }
    cVar3 = terrain_supports_person(point);
    if (cVar3 == '\0') {
      if ((person->flags4 & 0x800000) == 0) {
        return 4;
      }
      if ((terrain_categories[(&game_state.cells[0].category)[iVar6] & 0xf].kind & 0x3c) == 0) {
        return 4;
      }
      iVar6 = boat_in_cell(cell);
      if ((iVar6 == 0) && ((person->flags4 & 0x1000000) == 0)) {
        return 4;
      }
    }
    else if ((*(byte *)((int)&game_state.cells[0].flags + iVar6 + 1) & 2) != 0) {
      uVar4 = building_blocks_person(person,cell);
      return uVar4;
    }
  }
  return uVar4;
}
