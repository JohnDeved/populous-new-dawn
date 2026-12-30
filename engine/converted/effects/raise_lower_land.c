#include "../original.h"

// 00513d20
/* Raise (effect 44) or lower (45) the land at the cursor */

void raise_lower_land(T_object *param_1)

{
  int iVar1;
  bool bVar2;
  ushort uVar3;
  undefined1 uVar4;
  undefined1 uVar5;
  int iVar6;
  int iVar7;
  uint uVar8;
  short *psVar9;
  int iVar10;
  bool bVar11;
  char local_a;
  char cStack_9;
  char cStack_6;
  char cStack_5;
  undefined2 uStack_4;

  bVar11 = param_1->model != 0x2c;
  uVar4 = (undefined1)(param_1->x >> 8);
  uVar5 = (undefined1)(param_1->y >> 8);
  iVar7 = lsme_alt_alter_amt;
  if (bVar11) {
    iVar7 = -lsme_alt_alter_amt;
  }
  iVar7 = (&game_state.cells[0].height)
          [(((CONCAT11(uVar5,uVar4) & 0xfefe) & 0xfe) * 2 |
           (CONCAT11(uVar5,uVar4) & 0xfefe) & 0xfe00) * 2] + iVar7;
  if (iVar7 < 0) {
    iVar7 = 0;
  }
  if (0x400 < iVar7) {
    iVar7 = 0x400;
  }
  iVar1 = 5;
  uVar3 = CONCAT11(uVar5,uVar4) & 0xfefe;
  local_a = (char)uVar3;
  cStack_9 = (char)(uVar3 >> 8);
  cStack_5 = cStack_9 + -4;
  do {
    uStack_4 = (undefined2)iVar1;
    iVar10 = 5;
    cStack_6 = local_a + -4;
    do {
      iVar6 = cell_distance(CONCAT13(cStack_5,CONCAT12(cStack_6,CONCAT11(uVar5,uVar4))) & 0xfffffefe
                            ,CONCAT22(uStack_4,CONCAT11(cStack_5,cStack_6)));
      if (iVar6 < 0x401) {
        uVar8 = (CONCAT11(cStack_5,cStack_6) & 0xfe) * 2 | CONCAT11(cStack_5,cStack_6) & 0xfe00;
        if (bVar11) {
          iVar6 = 0x400 - (*(int *)(cosine_table +
                                   (iVar6 * 0x200 + (iVar6 * 0x200 >> 0x1f & 0x3ffU) >> 10 & 0x7ff)
                                   * 4) * (0x400 - iVar7) >> 0x10);
          bVar2 = true;
          if ((&game_state.cells[0].height)[uVar8 * 2] <= iVar6) goto LAB_00513e82;
        }
        else {
          iVar6 = *(int *)(cosine_table +
                          (iVar6 * 0x200 + (iVar6 * 0x200 >> 0x1f & 0x3ffU) >> 10 & 0x7ff) * 4) *
                  iVar7 >> 0x10;
          bVar2 = true;
          if (iVar6 <= (&game_state.cells[0].height)[uVar8 * 2]) {
LAB_00513e82:
            bVar2 = false;
          }
        }
        psVar9 = &game_state.cells[0].height + uVar8 * 2;
        if (bVar2) {
          *psVar9 = (short)iVar6;
          if ((short)iVar6 < 0) {
            *psVar9 = 0;
          }
          if (0x400 < *psVar9) {
            *psVar9 = 0x400;
          }
          notify_terrain_objects(1,CONCAT22(uStack_4,CONCAT11(cStack_5,cStack_6)),1,0xffffffff);
        }
      }
      cStack_6 = cStack_6 + '\x02';
      iVar10 = iVar10 + -1;
    } while (iVar10 != 0);
    iVar1 = iVar1 + -1;
    cStack_5 = cStack_5 + '\x02';
    if (iVar1 == 0) {
      queue_terrain_update
                (CONCAT13(cStack_5,CONCAT12(local_a + -4,CONCAT11(uVar5,uVar4))) & 0xfffffefe,4,1);
      remove_object(param_1);
      return;
    }
  } while( true );
}
