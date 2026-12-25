#include "../original.h"

// 00412960
/* Unlock the levels that follow a won level and point the star map at the next one */

void unlock_next_levels(int param_1)

{
  bool bVar1;
  bool bVar2;
  int iVar3;
  int iVar4;
  int *piVar5;
  int iVar6;
  byte *pbVar7;

  if ((PART(session_flags,3,1) & 2) == 0) {
    if (param_1 == 0) {
      play_video(s_FMV_pop3mask_tgq_00599ba0,1,0,0,music_volume);
    }
    bVar2 = false;
    iVar6 = 1;
    do {
      iVar4 = is_level_won(iVar6);
      if (iVar4 == 0) {
        bVar2 = true;
        break;
      }
      iVar6 = iVar6 + 1;
    } while (iVar6 < 0x1a);
    if (bVar2) {
      pls_num_3 = 0;
      if (0 < (int)pls_num) {
        piVar5 = (int *)(pls_entries_1 + 0x28);
        do {
          if (*piVar5 == iVar6) goto LAB_00412d85;
          piVar5 = piVar5 + 0xd;
          pls_num_3 = pls_num_3 + 1;
        } while ((int)pls_num_3 < (int)pls_num);
      }
    }
    else {
      pls_num_3 = 0;
      if (0 < (int)pls_num) {
        piVar5 = (int *)(pls_entries_1 + 0x28);
        do {
          if (*piVar5 == 0x19) goto LAB_00412d85;
          piVar5 = piVar5 + 0xd;
          pls_num_3 = pls_num_3 + 1;
        } while ((int)pls_num_3 < (int)pls_num);
      }
    }
    pls_num_3 = 0;
LAB_00412d85:
    level_table[*(int *)(pls_entries_1 + 0x28 + pls_num_3 * 0x34) * 0xa4 + 0x358] =
         level_table[*(int *)(pls_entries_1 + 0x28 + pls_num_3 * 0x34) * 0xa4 + 0x358] | 4;
  }
  else {
    iVar6 = *(int *)(pls_entries_1 + 0x28 + (int)pls_num_2 * 0x34);
    if (iVar6 == 0x18) {
      play_video(s_FMV_outro_tgq_00599bb4,1,0,0,music_volume);
    }
    else if (iVar6 == 0x19) {
      star_map_flags = 0;
      load_level_flags = load_level_flags | 0x80000;
      set_interface_state_2_3('\f');
      return;
    }
    do {
      bVar2 = false;
      switch(iVar6) {
      case 1:
      case 2:
      case 3:
      case 4:
      case 5:
      case 6:
      case 7:
      case 8:
      case 9:
      case 10:
      case 0xb:
      case 0xc:
      case 0xd:
      case 0xe:
      case 0xf:
        bVar1 = false;
        iVar4 = iVar6;
        do {
          iVar4 = iVar4 + 1;
          if (0x10 < iVar4) goto LAB_00412a1b;
          iVar3 = is_level_won(iVar4);
        } while (iVar3 != 0);
        bVar1 = true;
LAB_00412a1b:
        if (bVar1) {
          pls_num_3 = 0;
          if (0 < (int)pls_num) {
            piVar5 = (int *)(pls_entries_1 + 0x28);
            do {
              if (*piVar5 == iVar4) goto LAB_00412a47;
              piVar5 = piVar5 + 0xd;
              pls_num_3 = pls_num_3 + 1;
            } while ((int)pls_num_3 < (int)pls_num);
          }
          pls_num_3 = 0;
LAB_00412a47:
          level_table[*(int *)(pls_entries_1 + 0x28 + pls_num_3 * 0x34) * 0xa4 + 0x358] =
               level_table[*(int *)(pls_entries_1 + 0x28 + pls_num_3 * 0x34) * 0xa4 + 0x358] | 4;
          if (iVar4 == 0x10) {
            campaign_record[0x9fc] = campaign_record[0x9fc] | 4;
            campaign_record[0xaa0] = campaign_record[0xaa0] | 4;
            campaign_record[0xb44] = campaign_record[0xb44] | 4;
            campaign_record[0xbe8] = campaign_record[0xbe8] | 4;
          }
        }
        else {
          bVar2 = true;
          iVar6 = 0x10;
        }
        break;
      case 0x10:
      case 0x11:
      case 0x12:
      case 0x13:
        iVar4 = 0x10;
        pbVar7 = campaign_record + 0x9fc;
        bVar1 = false;
        do {
          *pbVar7 = *pbVar7 | 4;
          iVar3 = is_level_won(iVar4);
          if (iVar3 == 0) {
            bVar1 = true;
            break;
          }
          pbVar7 = pbVar7 + 0xa4;
          iVar4 = iVar4 + 1;
        } while (pbVar7 < campaign_record + 0xc8c);
        if (bVar1) {
          pls_num_3 = 0;
          if (0 < (int)pls_num) {
            piVar5 = (int *)(pls_entries_1 + 0x28);
            do {
              if (*piVar5 == iVar4) goto switchD_004129ad_default;
              piVar5 = piVar5 + 0xd;
              pls_num_3 = pls_num_3 + 1;
            } while ((int)pls_num_3 < (int)pls_num);
          }
          pls_num_3 = 0;
        }
        else {
          bVar2 = true;
          iVar6 = 0x14;
        }
        break;
      case 0x14:
      case 0x15:
        bVar1 = false;
        iVar4 = 0x14;
        do {
          iVar3 = is_level_won(iVar4);
          if (iVar3 == 0) {
            bVar1 = true;
            break;
          }
          iVar4 = iVar4 + 1;
        } while (iVar4 < 0x16);
        if (bVar1) {
          if (((iVar4 == 0x14) &&
              ((iVar3 = is_level_won(0x10), iVar3 == 0 || (iVar3 = is_level_won(0x11), iVar3 == 0)))
              ) || ((iVar4 == 0x15 &&
                    ((iVar3 = is_level_won(0x12), iVar3 == 0 ||
                     (iVar3 = is_level_won(0x13), iVar3 == 0)))))) {
            bVar2 = true;
            iVar6 = 0x10;
          }
          else {
            pls_num_3 = 0;
            if (0 < (int)pls_num) {
              piVar5 = (int *)(pls_entries_1 + 0x28);
              do {
                if (*piVar5 == iVar4) goto switchD_004129ad_default;
                piVar5 = piVar5 + 0xd;
                pls_num_3 = pls_num_3 + 1;
              } while ((int)pls_num_3 < (int)pls_num);
            }
            pls_num_3 = 0;
          }
        }
        else {
          bVar2 = true;
          iVar6 = 0x16;
        }
        break;
      case 0x16:
      case 0x17:
      case 0x18:
        bVar1 = false;
        for (iVar4 = iVar6; iVar4 < 0x1a; iVar4 = iVar4 + 1) {
          iVar3 = is_level_won(iVar4);
          if (iVar3 == 0) {
            bVar1 = true;
            break;
          }
        }
        if (bVar1) {
          pls_num_3 = 0;
          if (0 < (int)pls_num) {
            piVar5 = (int *)(pls_entries_1 + 0x28);
            do {
              if (*piVar5 == iVar4) goto LAB_00412ca7;
              piVar5 = piVar5 + 0xd;
              pls_num_3 = pls_num_3 + 1;
            } while ((int)pls_num_3 < (int)pls_num);
          }
        }
        else {
          pls_num_3 = 0;
          if (0 < (int)pls_num) {
            piVar5 = (int *)(pls_entries_1 + 0x28);
            do {
              if (*piVar5 == 0x19) goto LAB_00412ca7;
              piVar5 = piVar5 + 0xd;
              pls_num_3 = pls_num_3 + 1;
            } while ((int)pls_num_3 < (int)pls_num);
          }
        }
        goto LAB_00412ca1;
      case 0x19:
        pls_num_3 = 0;
        if (0 < (int)pls_num) {
          piVar5 = (int *)(pls_entries_1 + 0x28);
          do {
            if (*piVar5 == 0x19) goto LAB_00412ca7;
            piVar5 = piVar5 + 0xd;
            pls_num_3 = pls_num_3 + 1;
          } while ((int)pls_num_3 < (int)pls_num);
        }
LAB_00412ca1:
        pls_num_3 = 0;
LAB_00412ca7:
        level_table[*(int *)(pls_entries_1 + 0x28 + pls_num_3 * 0x34) * 0xa4 + 0x358] =
             level_table[*(int *)(pls_entries_1 + 0x28 + pls_num_3 * 0x34) * 0xa4 + 0x358] | 4;
      }
switchD_004129ad_default:
    } while (bVar2);
  }
  iVar6 = is_level_won(0x10);
  if ((iVar6 != 0) && (iVar6 = is_level_won(0x11), iVar6 != 0)) {
    campaign_record[0xc8c] = campaign_record[0xc8c] | 4;
  }
  iVar6 = is_level_won(0x12);
  if ((iVar6 != 0) && (iVar6 = is_level_won(0x13), iVar6 != 0)) {
    campaign_record[0xd30] = campaign_record[0xd30] | 4;
  }
  star_map_flags = 0;
  set_interface_state_2_3('\n');
  return;
}
