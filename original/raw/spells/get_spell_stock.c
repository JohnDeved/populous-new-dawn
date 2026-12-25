#include "../original.h"

// 004c2b40
/* Stored shots of a spell */

byte get_spell_stock(int tribe_num,int spell_type)

{
  return *(byte *)(spell_type + 0x96071e + tribe_num * 0x38) & 0xf;
}
