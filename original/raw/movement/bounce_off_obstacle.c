#include "../original.h"

// 004e9be0
/* Step a position back out of blocked cells and optionally reverse one push axis */

void bounce_off_obstacle(T_object *object,T_position *position,char reverse)

{
  T_cell *cell;
  uint uVar1;
  bool bVar2;
  char cVar3;
  ushort uVar4;
  ushort uVar5;
  byte bVar6;
  ushort uVar7;
  short sVar8;
  short sVar9;
  short *psVar10;
  undefined2 local_e;
  undefined2 local_c;

  bVar2 = true;
  local_c = CONCAT11((char)(position->y >> 8),(char)(position->x >> 8));
  cell = (T_cell *)(&game_state.cells[0].flags + ((local_c & 0xfe) * 2 | local_c & 0xfe00));
  uVar1 = cell->flags;
  if ((uVar1 & 0x80200) != 0) {
    if (((object->flags4 & 0x10007) != 0) && ((uVar1 & 0x200) != 0)) {
      cVar3 = building_blocks_person((T_person *)object,cell);
      if (cVar3 == '\0') {
        bVar2 = false;
      }
    }
    if (bVar2) {
      psVar10 = &object->push_x;
      sVar9 = -8;
      uVar7 = position->y;
      if (*psVar10 < 1) {
        sVar9 = 8;
      }
      sVar8 = -8;
      uVar5 = position->x;
      if (object->push_y < 1) {
        sVar8 = 8;
      }
      do {
        uVar4 = uVar5;
        uVar5 = uVar4 + sVar9;
        bVar6 = (byte)(uVar5 >> 8);
        uVar7 = uVar7 + sVar8;
        local_e = CONCAT11((char)(uVar7 >> 8),bVar6);
      } while (((&game_state.cells[0].flags)[(local_e & 0xfe) * 2 | local_e & 0xfe00] & 0x80200) !=
               0);
      if (reverse != '\0') {
        if (((byte)(uVar4 >> 8) & 0xfe) == (bVar6 & 0xfe)) {
          object->push_y = -object->push_y;
        }
        else {
          *psVar10 = -*psVar10;
        }
      }
      position->x = uVar5;
      position->y = uVar7;
    }
  }
  return;
}
