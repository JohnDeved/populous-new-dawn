#include "../original.h"

// 00447ac0
/* Find a low land cell in reach that is less than 400 units higher; return its centre */

byte find_creature_pasture(ushort *from,ushort *point_out,ushort angle,byte radius)

{
  short sVar1;
  byte index;
  char cVar2;
  uint uVar3;
  undefined2 local_10;
  undefined2 local_e;
  undefined4 local_c;
  undefined4 local_8;
  uint local_4;

  local_4 = 0;
  index = start_cell_search('\x02',angle,0,radius);
  if (index != 0) {
    local_10 = CONCAT11((char)(from[1] >> 8),(char)(*from >> 8)) & 0xfefe;
    do {
      cVar2 = next_search_cell(index,&local_8,&local_c);
      if (cVar2 == '\0') goto LAB_00447b8d;
      local_e = CONCAT11((char)local_c * '\x02' + PART(local_10,1,1),
                         (char)local_8 * '\x02' + (char)local_10);
      uVar3 = (local_e & 0xfe) * 2 | local_e & 0xfe00;
    } while ((((&game_state.cells[0].flags)[uVar3] & 0x20) == 0) ||
            (399 < (int)(&game_state.cells[0].height)[uVar3 * 2] - (int)(short)from[2]));
    local_4 = 1;
LAB_00447b8d:
    end_cell_search(index);
  }
  if (local_4 != 0) {
    local_c = local_e & 0xfffffffe;
    sVar1 = (short)local_c;
    PART(local_c,1,1) = (byte)(local_c >> 8) & 0xfe;
    local_8 = CONCAT22((ushort)PART(local_c,1,1) * 0x100 + 0x100,sVar1 * 0x100 + 0x100);
    *(uint *)point_out = local_8;
  }
  return local_4 & 0xff;
}
