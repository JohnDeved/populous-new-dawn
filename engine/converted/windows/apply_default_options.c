#include "../original.h"

// 0049a940
/* Write the defaults of the option table 005a9a60 */

void apply_default_options(void)

{
  char *pcVar1;
  uint *puVar2;
  uint uVar3;
  uint *puVar4;

  if (config_table[0].kind != 0xff) {
    puVar4 = &config_table[0].default_value;
    do {
      if ((*(byte *)((int)puVar4 + 0xb) & 8) != 0) {
        puVar2 = ((T_option *)(puVar4 + -2))->address;
        switch(*(byte *)((int)puVar4 + 10)) {
        case 1:
          *(char *)puVar2 = (char)*puVar4;
          break;
        case 2:
          *(short *)puVar2 = (short)*puVar4;
          break;
        case 3:
          *puVar2 = *puVar4;
          break;
        case 4:
          uVar3 = puVar4[-1];
          if ((*puVar4 & uVar3) == 0) {
            *puVar2 = *puVar2 & ~uVar3;
          }
          else {
            *puVar2 = *puVar2 | uVar3;
          }
        }
      }
      pcVar1 = (char *)((int)puVar4 + 0x1e);
      puVar4 = puVar4 + 5;
    } while (*pcVar1 != -1);
  }
  return;
}
