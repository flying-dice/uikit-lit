#import <Foundation/Foundation.h>
NS_ASSUME_NONNULL_BEGIN
/// -valueForKey: that returns nil instead of raising for undefined keys (CAFilter inputs etc.).
id _Nullable PBSafeValueForKey(id object, NSString *key);
/// Decode an NSValue holding a CAColorMatrix (20 floats). Returns nil for other types.
NSArray<NSNumber *> * _Nullable PBColorMatrixFromValue(id value);
NS_ASSUME_NONNULL_END
