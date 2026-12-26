#include "../original.h"

// 00518070
/* Test whether a cell is closed to the person whose route is being planned. */

undefined4 path_cell_blocked(ushort cell)

{
  int iVar1;
  T_cell *cell_00;
  undefined2 uVar2;
  undefined4 person;
  char cVar3;
  uint uVar4;
  int iVar5;
  T_object *poVar6;
  undefined4 uVar7;
  undefined2 unaff_retaddr;

  person = PART(game_state,755280,4);
  uVar2 = PART(game_state,755258,2);
  uVar7 = 0;
  uVar4 = (cell & 0xfe) * 2 | cell & 0xfe00;
  iVar1 = uVar4 * 4;
  cell_00 = (T_cell *)(&game_state.cells[0].flags + uVar4);
  if ((*(uint *)(PART(game_state,755280,4) + 0x10) & 0x10007) == 0) {
    if ((cell_00->flags & 0x200) != 0) {
      if ((*(byte *)(PART(game_state,755280,4) + 0xf) & 0x20) == 0) {
        uVar7 = 1;
      }
      else {
        poVar6 = building_at_person((T_object *)PART(game_state,755280,4),'\0');
        if ((poVar6 == (T_object *)0x0) ||
           (((&game_state.cells[0].building)[uVar4 * 2] & 0x3ff) != poVar6->id)) {
          return 1;
        }
      }
      return uVar7;
    }
    if ((((cell_00->flags & 4) == 0) &&
        (iVar5 = terrain_cell_height_range(CONCAT22(unaff_retaddr,cell) & 0xfffffefe),
        iVar5 <= (short)uVar2)) &&
       ((terrain_categories[(&game_state.cells[0].category)[iVar1] & 0xf].kind & 1) != 0)) {
      return 0;
    }
    return 1;
  }
  if ((((cell_00->flags & 4) != 0) ||
      (iVar5 = terrain_cell_height_range(CONCAT22(unaff_retaddr,cell) & 0xfffffefe),
      (short)uVar2 < iVar5)) ||
     ((terrain_categories[(&game_state.cells[0].category)[iVar1] & 0xf].kind & 1) == 0)) {
    return 1;
  }
  if ((*(byte *)((int)&game_state.cells[0].flags + iVar1 + 1) & 2) == 0) {
    return 0;
  }
  cVar3 = building_blocks_person((T_person *)person,cell_00);
  if (cVar3 == '\0') {
    return 0;
  }
  return 1;
}
