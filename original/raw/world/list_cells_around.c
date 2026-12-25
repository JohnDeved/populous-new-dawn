#include "../original.h"

// 0049c7a0
/* List all cells within search radius 3 of a position */

void list_cells_around(undefined2 *param_1,int param_2,int *param_3)

{
  byte index;
  char cVar1;
  int iVar2;
  ushort *puVar3;
  undefined2 local_c;
  undefined2 local_a;
  uint local_8;
  uint local_4;

  iVar2 = 0;
  index = start_cell_search('\x02',0,0,3);
  if (index != 0) {
    local_c = CONCAT11((char)((ushort)param_1[1] >> 8),(char)((ushort)*param_1 >> 8)) & 0xfefe;
    cVar1 = next_search_cell(index,&local_4,&local_8);
    if (cVar1 != '\0') {
      puVar3 = (ushort *)(param_2 + 4);
      do {
        iVar2 = iVar2 + 1;
        local_a = CONCAT11((char)local_8 * '\x02' + PART(local_c,1,1),
                           (char)local_4 * '\x02' + (char)local_c);
        *puVar3 = local_a;
        *(uint *)(puVar3 + -2) = ((local_a & 0xfe) * 2 | local_a & 0xfe00) * 4 + 0x8a03e4;
        cVar1 = next_search_cell(index,&local_4,&local_8);
        puVar3 = puVar3 + 4;
      } while (cVar1 != '\0');
    }
    cell_search_ARRAY_0089290d[index].enabled = 0;
  }
  *param_3 = iVar2;
  return;
}
