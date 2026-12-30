#include "../original.h"

// 00431c40
/* Fall, bounce and stack the message tabs */

void move_messages(void)

{
  T_message *pmVar1;
  T_message *pmVar2;
  int iVar3;
  T_message *pmVar4;
  uint uVar5;
  int iVar6;

  pmVar2 = oldest_message;
  do {
    if (pmVar2 == (T_message *)0x0) {
      return;
    }
    pmVar2->y = pmVar2->y + pmVar2->speed;
    uVar5 = pmVar2->flags & 0xfffbffff;
    pmVar2->flags = uVar5;
    if (pmVar2->speed != 0) {
      if (pmVar2->speed < 1) {
        pmVar4 = pmVar2->older_first_next;
        if ((pmVar4 != (T_message *)0x0) && (iVar3 = pmVar4->y + pmVar4->height, pmVar2->y <= iVar3))
        {
          pmVar2->flags = uVar5 | 0x80000;
          pmVar2->y = iVar3;
          if (-0x556 < pmVar2->speed) goto LAB_00431dba;
          pmVar4 = pmVar2->older_first_next;
          do {
            pmVar1 = pmVar4;
            if ((pmVar1 == (T_message *)0x0) ||
               (pmVar4 = pmVar1->older_first_next, pmVar4 == (T_message *)0x0)) break;
          } while (pmVar1->y <= pmVar4->y + pmVar4->height);
          iVar3 = (int)message_kinds[(char)pmVar2->kind].bounce * pmVar2->speed;
          pmVar1->speed = (int)(iVar3 + (iVar3 >> 0x1f & 0xffU)) >> 8;
          pmVar2->speed = 0;
        }
      }
      else {
        iVar3 = DAT_00683b80;
        if (pmVar2->younger_first_next != (T_message *)0x0) {
          iVar3 = pmVar2->younger_first_next->y;
        }
        iVar3 = iVar3 - pmVar2->height;
        if (iVar3 <= pmVar2->y) {
          pmVar2->flags = uVar5 | 0x80000;
          pmVar2->y = iVar3;
          iVar3 = pmVar2->speed;
          if (iVar3 < 0x556) {
LAB_00431dba:
            pmVar2->speed = 0;
            pmVar2->flags = pmVar2->flags | 0x40000;
          }
          else {
            pmVar4 = pmVar2->younger_first_next;
            if (pmVar2->younger_first_next != (T_message *)0x0) {
              do {
                pmVar1 = pmVar4->younger_first_next;
                iVar6 = DAT_00683b80;
                if (pmVar1 != (T_message *)0x0) {
                  iVar6 = pmVar1->y;
                }
              } while ((iVar6 - pmVar4->height <= pmVar4->y) &&
                      (pmVar4 = pmVar1, pmVar1 != (T_message *)0x0));
              if (pmVar4 != (T_message *)0x0) {
                iVar3 = message_kinds[(char)pmVar2->kind].bounce * iVar3;
                pmVar4->speed = (int)(iVar3 + (iVar3 >> 0x1f & 0xffU)) >> 8;
                pmVar2->speed = 0;
                goto LAB_00431dc8;
              }
            }
            iVar3 = message_kinds[(char)pmVar2->kind].bounce * iVar3;
            pmVar2->speed = -((int)(iVar3 + (iVar3 >> 0x1f & 0xffU)) >> 8);
            play_sound(0,0xe4,1);
          }
        }
      }
    }
LAB_00431dc8:
    pmVar2->speed = pmVar2->speed + 0x555;
    pmVar2 = pmVar2->older_first_next;
  } while( true );
}
