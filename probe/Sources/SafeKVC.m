#import "SafeKVC.h"
#include <string.h>

id PBSafeValueForKey(id object, NSString *key) {
    @try { return [object valueForKey:key]; }
    @catch (NSException *e) { return nil; }
}

NSArray<NSNumber *> *PBColorMatrixFromValue(id value) {
    if (![value isKindOfClass:[NSValue class]]) return nil;
    NSValue *v = (NSValue *)value;
    NSUInteger size = 0;
    NSGetSizeAndAlignment([v objCType], &size, NULL);
    if (size != sizeof(float) * 20) return nil;
    float m[20];
    [v getValue:m size:sizeof(m)];
    NSMutableArray *out = [NSMutableArray arrayWithCapacity:20];
    for (int i = 0; i < 20; i++) [out addObject:@(m[i])];
    return out;
}
