#include "../original.h"

// 0040b860
/* Test that the three lanes of water in front of a dock are at height 0 */

undefined1 dock_lane_is_clear(int param_1,int param_2,char param_3)

{
  char cVar1;
  char cVar2;
  ushort uVar3;
  int iVar4;
  int iVar5;
  undefined2 local_c;
  undefined2 local_a;
  byte *local_8;
  int local_4;

  local_4 = 0;
  if (param_2 < 1) {
    return 1;
  }
  local_8 = (byte *)(param_1 + 6);
  do {
    if ((*local_8 & 0x80) != 0) {
      local_c = *(ushort *)(local_8 + -2);
      iVar4 = 0;
      do {
        iVar5 = 0;
        do {
          local_a = local_c;
          uVar3 = local_a;
          PART(local_a,0,1) = (char)local_c;
          cVar1 = (char)local_a;
          PART(local_a,1,1) = (char)(local_c >> 8);
          cVar2 = PART(local_a,1,1);
          if (iVar5 == 1) {
            switch(param_3 + 1U & 3) {
            case 0:
sw_0040b8e2_caseD_0:
              local_a = CONCAT11(PART(local_a,1,1) + '\x02',(char)local_a);
              uVar3 = local_a;
              break;
            case 1:
sw_0040b8e2_caseD_1:
              local_a = CONCAT11(PART(local_a,1,1),(char)local_a + '\x02');
              uVar3 = local_a;
              break;
            case 2:
sw_0040b8e2_caseD_2:
              local_a = CONCAT11(PART(local_a,1,1) + -2,(char)local_a);
              uVar3 = local_a;
              break;
            case 3:
sw_0040b8e2_caseD_3:
              local_a = CONCAT11(PART(local_a,1,1),(char)local_a + -2);
              uVar3 = local_a;
            }
          }
          else if (iVar5 == 2) {
            switch(param_3 - 1U & 3) {
            case 0:
              goto sw_0040b8e2_caseD_0;
            case 1:
              goto sw_0040b8e2_caseD_1;
            case 2:
              goto sw_0040b8e2_caseD_2;
            case 3:
              goto sw_0040b8e2_caseD_3;
            }
          }
          local_a = uVar3;
          if (0 < (&game_state.cells[0].height)[((local_a & 0xfe) * 2 | local_a & 0xfe00) * 2]) {
            return 0;
          }
          iVar5 = iVar5 + 1;
        } while (iVar5 < 3);
        iVar4 = iVar4 + 1;
        switch(param_3) {
        case '\0':
          local_c = CONCAT11(cVar2 + '\x02',cVar1);
          break;
        case '\x01':
          local_c = CONCAT11(cVar2,cVar1 + '\x02');
          break;
        case '\x02':
          local_c = CONCAT11(cVar2 + -2,cVar1);
          break;
        case '\x03':
          local_c = CONCAT11(cVar2,cVar1 + -2);
        }
      } while (iVar4 < 6);
    }
    local_8 = local_8 + 8;
    local_4 = local_4 + 1;
    if (param_2 <= local_4) {
      return 1;
    }
  } while( true );
}
