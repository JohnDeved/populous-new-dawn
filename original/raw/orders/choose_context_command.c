#include "../original.h"

// 00437750
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Order a click would give, from the context bits and the models selected */

void choose_context_command(void)

{
  T_object *poVar1;
  int iVar2;
  int iVar3;
  T_object *poVar4;
  uint uVar5;
  byte *pbVar6;
  byte *pbVar7;
  bool bVar8;
  uint local_44;
  int local_38;
  struct __attribute__((packed)) { byte local_34[24]; uint local_1c; byte local_18[24]; } frame_34;

  iVar2 = (int)player_tribe;
  local_38 = 0;
  pbVar6 = frame_34.local_18;
  for (iVar3 = 6; iVar3 != 0; iVar3 = iVar3 + -1) {
    pbVar6[0] = 0xff;
    pbVar6[1] = 0xff;
    pbVar6[2] = 0xff;
    pbVar6[3] = 0xff;
    pbVar6 = pbVar6 + 4;
  }
  if (((PART(load_level_flags,2,1) & 2) == 0) || ((PART(load_level_flags,2,1) & 4) != 0)) {
    local_38 = 1;
    frame_34.local_18[0] = click_choices[click_choice];
  }
  click_choice = 0;
  if ((game_state.tribes[iVar2].flags & 4) == 0) {
    pbVar6 = frame_34.local_34;
    for (iVar3 = 6; iVar3 != 0; iVar3 = iVar3 + -1) {
      pbVar6[0] = 0;
      pbVar6[1] = 0;
      pbVar6[2] = 0;
      pbVar6[3] = 0;
      pbVar6 = pbVar6 + 4;
    }
    bVar8 = (game_state.tribes[iVar2].selected_models & 0x80) != 0;
    if (bVar8) {
      frame_34.local_34[0] = 7;
      frame_34.local_34[1] = 0;
      frame_34.local_34[2] = 0;
      frame_34.local_34[3] = 0;
    }
    local_44 = (uint)bVar8;
    if ((game_state.tribes[iVar2].selected_models & 4) != 0) {
      pbVar6 = frame_34.local_34 + local_44 * 4;
      pbVar6[0] = 2;
      pbVar6[1] = 0;
      pbVar6[2] = 0;
      pbVar6[3] = 0;
      local_44 = local_44 + 1;
    }
    if ((game_state.tribes[iVar2].selected_models & 8) != 0) {
      pbVar6 = frame_34.local_34 + local_44 * 4;
      pbVar6[0] = 3;
      pbVar6[1] = 0;
      pbVar6[2] = 0;
      pbVar6[3] = 0;
      local_44 = local_44 + 1;
    }
    if ((game_state.tribes[iVar2].selected_models & 0x40) != 0) {
      pbVar6 = frame_34.local_34 + local_44 * 4;
      pbVar6[0] = 6;
      pbVar6[1] = 0;
      pbVar6[2] = 0;
      pbVar6[3] = 0;
      local_44 = local_44 + 1;
    }
    if ((game_state.tribes[iVar2].selected_models & 0x10) != 0) {
      pbVar6 = frame_34.local_34 + local_44 * 4;
      pbVar6[0] = 4;
      pbVar6[1] = 0;
      pbVar6[2] = 0;
      pbVar6[3] = 0;
      local_44 = local_44 + 1;
    }
    if ((game_state.tribes[iVar2].selected_models & 0x20) != 0) {
      pbVar6 = frame_34.local_34 + local_44 * 4;
      pbVar6[0] = 5;
      pbVar6[1] = 0;
      pbVar6[2] = 0;
      pbVar6[3] = 0;
      local_44 = local_44 + 1;
    }
    uVar5 = 0;
    if (((click_context & 0x4000) != 0) && ((click_context & 0x620) == 0)) {
      uVar5 = 0x18;
    }
    iVar3 = 0;
    if (uVar5 == 0) {
LAB_00437902:
      if (((click_context & 0x40000) != 0) && ((click_context & 0x100000) != 0)) {
        uVar5 = 0x1e;
      }
      iVar3 = 0;
      if (uVar5 != 0) {
        bVar8 = false;
        if (local_44 != 0) {
          pbVar6 = frame_34.local_34;
          do {
            if (bVar8) goto LAB_0043795d;
            if ((order_types[uVar5].people & 1 << (*pbVar6 & 0x1f)) != 0) {
              bVar8 = true;
            }
            pbVar6 = pbVar6 + 4;
            iVar3 = iVar3 + 1;
          } while (iVar3 < (int)local_44);
        }
        if (!bVar8) {
          uVar5 = 0;
        }
      }
LAB_0043795d:
      iVar3 = 0;
      if (uVar5 == 0) {
        frame_34.local_1c = click_context & 4;
        if ((frame_34.local_1c != 0) && (game_state.tribes[iVar2].selected_models == 0x10)) {
          uVar5 = (-(uint)((click_context & 0x1000000) == 0) & 0xffffffe7) + 0x1c;
          if (uVar5 != 0) {
            bVar8 = false;
            if (local_44 != 0) {
              pbVar6 = frame_34.local_34;
              do {
                if (bVar8) goto LAB_004379dc;
                if ((order_types[uVar5 & 0xff].people & 1 << (*pbVar6 & 0x1f)) != 0) {
                  bVar8 = true;
                }
                pbVar6 = pbVar6 + 4;
                iVar3 = iVar3 + 1;
              } while (iVar3 < (int)local_44);
            }
            if (!bVar8) {
              uVar5 = 0;
            }
          }
LAB_004379dc:
          if (uVar5 != 0) goto LAB_00437f7b;
        }
        if (frame_34.local_1c != 0) {
          uVar5 = 0x1c;
        }
        iVar3 = 0;
        if (uVar5 != 0) {
          bVar8 = false;
          if (local_44 != 0) {
            pbVar6 = frame_34.local_34;
            do {
              if (bVar8) goto LAB_00437a37;
              if ((order_types[uVar5 & 0xff].people & 1 << (*pbVar6 & 0x1f)) != 0) {
                bVar8 = true;
              }
              pbVar6 = pbVar6 + 4;
              iVar3 = iVar3 + 1;
            } while (iVar3 < (int)local_44);
          }
          if (!bVar8) {
            uVar5 = 0;
          }
LAB_00437a37:
          if (uVar5 != 0) goto LAB_00437f7b;
        }
        if ((click_context & 8) != 0) {
          uVar5 = (-(uint)(game_state.tribes[iVar2].selected_models == 0x20) & 6) + 7;
        }
        iVar3 = 0;
        if (uVar5 != 0) {
          bVar8 = false;
          if (local_44 != 0) {
            pbVar6 = frame_34.local_34;
            do {
              if (bVar8) goto LAB_00437aa3;
              if ((order_types[uVar5 & 0xff].people & 1 << (*pbVar6 & 0x1f)) != 0) {
                bVar8 = true;
              }
              pbVar6 = pbVar6 + 4;
              iVar3 = iVar3 + 1;
            } while (iVar3 < (int)local_44);
          }
          if (!bVar8) {
            uVar5 = 0;
          }
LAB_00437aa3:
          if (uVar5 != 0) goto LAB_00437f7b;
        }
        if ((click_context & 0x400) != 0) {
          uVar5 = 0x16;
        }
        iVar3 = 0;
        if (uVar5 != 0) {
          bVar8 = false;
          if (local_44 != 0) {
            pbVar6 = frame_34.local_34;
            do {
              if (bVar8) goto LAB_00437afe;
              if ((order_types[uVar5 & 0xff].people & 1 << (*pbVar6 & 0x1f)) != 0) {
                bVar8 = true;
              }
              pbVar6 = pbVar6 + 4;
              iVar3 = iVar3 + 1;
            } while (iVar3 < (int)local_44);
          }
          if (!bVar8) {
            uVar5 = 0;
          }
LAB_00437afe:
          if (uVar5 != 0) goto LAB_00437f7b;
        }
        if ((click_context & 0x2000) != 0) {
          uVar5 = 0x10;
        }
        iVar3 = 0;
        if (uVar5 != 0) {
          bVar8 = false;
          if (local_44 != 0) {
            pbVar6 = frame_34.local_34;
            do {
              if (bVar8) goto LAB_00437b59;
              if ((order_types[uVar5 & 0xff].people & 1 << (*pbVar6 & 0x1f)) != 0) {
                bVar8 = true;
              }
              pbVar6 = pbVar6 + 4;
              iVar3 = iVar3 + 1;
            } while (iVar3 < (int)local_44);
          }
          if (!bVar8) {
            uVar5 = 0;
          }
LAB_00437b59:
          if (uVar5 != 0) goto LAB_00437f7b;
        }
        if (((click_context & 0x400000) != 0) && ((click_context & 0x100000) != 0)) {
          uVar5 = 0x22;
        }
        iVar3 = 0;
        if (uVar5 != 0) {
          bVar8 = false;
          if (local_44 != 0) {
            pbVar6 = frame_34.local_34;
            do {
              if (bVar8) goto LAB_00437bbb;
              if ((order_types[uVar5 & 0xff].people & 1 << (*pbVar6 & 0x1f)) != 0) {
                bVar8 = true;
              }
              pbVar6 = pbVar6 + 4;
              iVar3 = iVar3 + 1;
            } while (iVar3 < (int)local_44);
          }
          if (!bVar8) {
            uVar5 = 0;
          }
LAB_00437bbb:
          if (uVar5 != 0) goto LAB_00437f7b;
        }
        if ((click_context & 2) != 0) {
          if (((click_context & 0x80) == 0) || ((click_context & 0x10000) != 0)) {
            uVar5 = 0x13;
          }
          else {
            uVar5 = (-(uint)((click_context & 0x8000) == 0) & 0xfffffffc) + 10;
          }
        }
        iVar3 = 0;
        if (uVar5 != 0) {
          bVar8 = false;
          if (local_44 != 0) {
            pbVar6 = frame_34.local_34;
            do {
              if (bVar8) goto LAB_00437c3a;
              if ((order_types[uVar5 & 0xff].people & 1 << (*pbVar6 & 0x1f)) != 0) {
                bVar8 = true;
              }
              pbVar6 = pbVar6 + 4;
              iVar3 = iVar3 + 1;
            } while (iVar3 < (int)local_44);
          }
          if (!bVar8) {
            uVar5 = 0;
          }
LAB_00437c3a:
          if (uVar5 != 0) goto LAB_00437f7b;
        }
        if ((click_context & 0x20) != 0) {
          if ((click_context & 0x80) == 0) {
            uVar5 = (-(uint)(game_state.tribes[iVar2].selected_models == 0x20) & 0xfffffffc) + 0x13;
          }
          else if ((click_context & 0x10000) == 0) {
            uVar5 = (-(uint)((click_context & 0x8000) == 0) & 0xfffffffe) + 10;
          }
          else {
            uVar5 = 0x13;
          }
        }
        iVar3 = 0;
        if (uVar5 != 0) {
          bVar8 = false;
          if (local_44 != 0) {
            pbVar6 = frame_34.local_34;
            do {
              if (bVar8) goto LAB_00437cd1;
              if ((order_types[uVar5 & 0xff].people & 1 << (*pbVar6 & 0x1f)) != 0) {
                bVar8 = true;
              }
              pbVar6 = pbVar6 + 4;
              iVar3 = iVar3 + 1;
            } while (iVar3 < (int)local_44);
          }
          if (!bVar8) {
            uVar5 = 0;
          }
LAB_00437cd1:
          if (uVar5 != 0) goto LAB_00437f7b;
        }
        if ((click_context & 0x1000) != 0) {
          uVar5 = 0xb;
        }
        bVar8 = false;
        if (uVar5 != 0) {
          iVar3 = 0;
          if (local_44 != 0) {
            pbVar6 = frame_34.local_34;
            do {
              if (bVar8) goto LAB_00437d2d;
              if ((order_types[uVar5 & 0xff].people & 1 << (*pbVar6 & 0x1f)) != 0) {
                bVar8 = true;
              }
              pbVar6 = pbVar6 + 4;
              iVar3 = iVar3 + 1;
            } while (iVar3 < (int)local_44);
          }
          if (!bVar8) {
            uVar5 = 0;
          }
LAB_00437d2d:
          if (uVar5 != 0) goto LAB_00437f7b;
        }
        if (((click_context & 0x200) != 0) && (game_state.tribes[iVar2].selected_models == 0x80)) {
          uVar5 = 0x14;
        }
        bVar8 = false;
        if (uVar5 != 0) {
          iVar3 = 0;
          if (local_44 != 0) {
            pbVar6 = frame_34.local_34;
            do {
              if (bVar8) goto LAB_00437d96;
              if ((order_types[uVar5 & 0xff].people & 1 << (*pbVar6 & 0x1f)) != 0) {
                bVar8 = true;
              }
              pbVar6 = pbVar6 + 4;
              iVar3 = iVar3 + 1;
            } while (iVar3 < (int)local_44);
          }
          if (!bVar8) {
            uVar5 = 0;
          }
LAB_00437d96:
          if (uVar5 != 0) goto LAB_00437f7b;
        }
        if ((click_context & 0x20000) != 0) {
          uVar5 = 0x1d;
        }
        bVar8 = false;
        if (uVar5 != 0) {
          iVar3 = 0;
          if (local_44 != 0) {
            pbVar6 = frame_34.local_34;
            do {
              if (bVar8) goto LAB_00437df1;
              if ((order_types[uVar5 & 0xff].people & 1 << (*pbVar6 & 0x1f)) != 0) {
                bVar8 = true;
              }
              pbVar6 = pbVar6 + 4;
              iVar3 = iVar3 + 1;
            } while (iVar3 < (int)local_44);
          }
          if (!bVar8) {
            uVar5 = 0;
          }
LAB_00437df1:
          if (uVar5 != 0) goto LAB_00437f7b;
        }
        if ((click_context & 0x800) != 0) {
          uVar5 = 0x1b;
        }
        bVar8 = false;
        if (uVar5 != 0) {
          iVar3 = 0;
          if (local_44 != 0) {
            pbVar6 = frame_34.local_34;
            do {
              if (bVar8) goto LAB_00437e4c;
              if ((order_types[uVar5 & 0xff].people & 1 << (*pbVar6 & 0x1f)) != 0) {
                bVar8 = true;
              }
              pbVar6 = pbVar6 + 4;
              iVar3 = iVar3 + 1;
            } while (iVar3 < (int)local_44);
          }
          if (!bVar8) {
            uVar5 = 0;
          }
LAB_00437e4c:
          if (uVar5 != 0) goto LAB_00437f7b;
        }
        if ((click_context & 0x80000) != 0) {
          uVar5 = 0x21;
        }
        bVar8 = false;
        if (uVar5 != 0) {
          iVar3 = 0;
          if (local_44 != 0) {
            pbVar6 = frame_34.local_34;
            do {
              if (bVar8) goto LAB_00437ea7;
              if ((order_types[uVar5 & 0xff].people & 1 << (*pbVar6 & 0x1f)) != 0) {
                bVar8 = true;
              }
              pbVar6 = pbVar6 + 4;
              iVar3 = iVar3 + 1;
            } while (iVar3 < (int)local_44);
          }
          if (!bVar8) {
            uVar5 = 0;
          }
LAB_00437ea7:
          if (uVar5 != 0) goto LAB_00437f7b;
        }
        if ((click_context & 0x200000) != 0) {
          uVar5 = 0x13;
        }
        bVar8 = false;
        if (uVar5 != 0) {
          iVar3 = 0;
          if (local_44 != 0) {
            pbVar6 = frame_34.local_34;
            do {
              if (bVar8) goto LAB_00437f02;
              if ((order_types[uVar5 & 0xff].people & 1 << (*pbVar6 & 0x1f)) != 0) {
                bVar8 = true;
              }
              pbVar6 = pbVar6 + 4;
              iVar3 = iVar3 + 1;
            } while (iVar3 < (int)local_44);
          }
          if (!bVar8) {
            uVar5 = 0;
          }
LAB_00437f02:
          if (uVar5 != 0) goto LAB_00437f7b;
        }
        if (((click_context & 0x100) != 0) &&
           ((game_state.tribes[iVar2].selected_models != 0x10 ||
            (uVar5 = 3, (click_context & 0x1000000) != 0)))) {
          uVar5 = 0x13;
        }
        bVar8 = false;
        if (uVar5 != 0) {
          iVar2 = 0;
          if (local_44 != 0) {
            pbVar6 = frame_34.local_34;
            do {
              if (bVar8) goto LAB_00437f72;
              if ((order_types[uVar5 & 0xff].people & 1 << (*pbVar6 & 0x1f)) != 0) {
                bVar8 = true;
              }
              pbVar6 = pbVar6 + 4;
              iVar2 = iVar2 + 1;
            } while (iVar2 < (int)local_44);
          }
          if (!bVar8) {
            uVar5 = 0;
          }
LAB_00437f72:
          if (uVar5 != 0) goto LAB_00437f7b;
        }
        uVar5 = 3;
      }
    }
    else {
      bVar8 = false;
      if (local_44 != 0) {
        pbVar6 = frame_34.local_34;
        do {
          if (bVar8) goto LAB_004378fa;
          if ((order_types[uVar5].people & 1 << (*pbVar6 & 0x1f)) != 0) {
            bVar8 = true;
          }
          pbVar6 = pbVar6 + 4;
          iVar3 = iVar3 + 1;
        } while (iVar3 < (int)local_44);
      }
      if (!bVar8) {
        uVar5 = 0;
      }
LAB_004378fa:
      if (uVar5 == 0) goto LAB_00437902;
    }
LAB_00437f7b:
    iVar2 = 0;
    bVar8 = false;
    if (local_38 != 0) {
      do {
        if (frame_34.local_18[iVar2] == uVar5) {
          bVar8 = true;
          break;
        }
        iVar2 = iVar2 + 1;
      } while (iVar2 < local_38);
    }
    if (bVar8) goto LAB_004380ab;
  }
  else {
    if ((click_context & 4) == 0) {
      if ((click_context & 0x400) == 0) {
        if ((click_context & 2) == 0) {
          if ((click_context & 0x20) == 0) {
            uVar5 = (-(uint)((click_context & 0x1000) == 0) & 0xfffffff8) + 0xb;
          }
          else if ((click_context & 0x80) == 0) {
            uVar5 = 0x13;
          }
          else {
            poVar4 = (T_object *)0x0;
            if ((((ushort)click_cell_object != 0) &&
                (poVar1 = object_by_id[(ushort)click_cell_object], (poVar1->flags2 & 1) == 0)) &&
               (poVar1->class != 0)) {
              poVar4 = poVar1;
            }
            if (((poVar4 == (T_object *)0x0) || (poVar4->class != 2)) ||
               ((unit_type_array_building[poVar4->model].flags & 1) == 0)) {
              uVar5 = 0x13;
              if ((poVar4 != (T_object *)0x0) && (poVar4->tribe == player_tribe)) {
                uVar5 = 3;
              }
            }
            else {
              uVar5 = 8;
            }
          }
        }
        else {
          uVar5 = (-(uint)((click_context & 0x80) == 0) & 0x10) + 3;
        }
      }
      else {
        uVar5 = 0x16;
      }
    }
    else {
      uVar5 = 0x1c;
    }
    iVar2 = 0;
    bVar8 = false;
    if (local_38 != 0) {
      do {
        if (frame_34.local_18[iVar2] == uVar5) {
          bVar8 = true;
          break;
        }
        iVar2 = iVar2 + 1;
      } while (iVar2 < local_38);
    }
    if (bVar8) goto LAB_004380ab;
  }
  frame_34.local_18[local_38] = (byte)uVar5;
  local_38 = local_38 + 1;
LAB_004380ab:
  click_choice_count = (byte)local_38;
  pbVar6 = frame_34.local_18;
  pbVar7 = click_choices;
  for (iVar2 = 6; iVar2 != 0; iVar2 = iVar2 + -1) {
    *(undefined4 *)pbVar7 = *(undefined4 *)pbVar6;
    pbVar6 = pbVar6 + 4;
    pbVar7 = pbVar7 + 4;
  }
  if (click_choice_count != 0) {
    _DAT_00895e92 = (ushort)(0x800 / (ulonglong)(longlong)(int)(uint)click_choice_count) & 0x7ff;
  }
  return;
}
