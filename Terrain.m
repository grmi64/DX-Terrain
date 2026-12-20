#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>

@interface Terrain : NSObject <NSApplicationDelegate,WKNavigationDelegate,WKScriptMessageHandler,WKScriptMessageHandlerWithReply>
@property(strong) NSWindow *window;
@property(strong) WKWebView *web;
@end
@implementation Terrain
- (NSURL *)page {return [NSBundle.mainBundle URLForResource:@"terrain" withExtension:@"html"];}
- (void)load:(id)sender {[self.web loadFileURL:self.page allowingReadAccessToURL:self.page];}
- (void)applicationDidFinishLaunching:(NSNotification*)note {
    NSMenu *bar=[NSMenu new];
    NSMenu *app=[NSMenu new];
    [bar addItemWithTitle:@"" action:nil keyEquivalent:@""].submenu=app;
    [app addItemWithTitle:@"About DX Terrain" action:@selector(orderFrontStandardAboutPanel:) keyEquivalent:@""];
    [app addItemWithTitle:@"Hide DX Terrain" action:@selector(hide:) keyEquivalent:@"h"];
    [app addItemWithTitle:@"Quit DX Terrain" action:@selector(terminate:) keyEquivalent:@"q"];
    NSMenu *file=[[NSMenu alloc] initWithTitle:@"File"];
    [bar addItemWithTitle:@"File" action:nil keyEquivalent:@""].submenu=file;
    [file addItemWithTitle:@"Export Horizon CSV…" action:@selector(exportData:) keyEquivalent:@"s"].target=self;
    [file addItemWithTitle:@"Reload Terrain" action:@selector(load:) keyEquivalent:@"r"].target=self;
    [file addItemWithTitle:@"Close Window" action:@selector(performClose:) keyEquivalent:@"w"];
    NSMenu *edit=[[NSMenu alloc] initWithTitle:@"Edit"];
    [bar addItemWithTitle:@"Edit" action:nil keyEquivalent:@""].submenu=edit;
    [edit addItemWithTitle:@"Cut" action:@selector(cut:) keyEquivalent:@"x"];
    [edit addItemWithTitle:@"Copy" action:@selector(copy:) keyEquivalent:@"c"];
    [edit addItemWithTitle:@"Paste" action:@selector(paste:) keyEquivalent:@"v"];
    [edit addItemWithTitle:@"Select All" action:@selector(selectAll:) keyEquivalent:@"a"];
    NSApp.mainMenu=bar;
    NSRect screen=NSScreen.mainScreen.visibleFrame;
    NSRect frame=NSMakeRect(0,0,MIN(1210,screen.size.width-40),MIN(1040,screen.size.height-70));
    self.window=[[NSWindow alloc] initWithContentRect:frame styleMask:NSWindowStyleMaskTitled|NSWindowStyleMaskClosable|NSWindowStyleMaskMiniaturizable|NSWindowStyleMaskResizable backing:NSBackingStoreBuffered defer:NO];
    self.window.releasedWhenClosed=NO;
    self.window.minSize=NSMakeSize(410,490);
    self.window.title=@"DX Terrain";
    self.window.appearance=[NSAppearance appearanceNamed:NSAppearanceNameDarkAqua];
    WKWebViewConfiguration *config=[WKWebViewConfiguration new];
    [config.userContentController addScriptMessageHandler:self name:@"saveCSV"];
    [config.userContentController addScriptMessageHandler:self name:@"units"];
    [config.userContentController addScriptMessageHandler:self name:@"profileMode"];
    for(NSString *key in @[@"tile",@"cached",@"station"])
        [config.userContentController addScriptMessageHandlerWithReply:self contentWorld:WKContentWorld.pageWorld name:key];
    BOOL metric=[[NSUserDefaults.standardUserDefaults stringForKey:@"TerrainUnits"] isEqual:@"metric"];
    NSString *js=metric?@"window.terrainUnits='metric'":@"window.terrainUnits='imperial'";
    NSString *mode=[NSUserDefaults.standardUserDefaults stringForKey:@"TerrainProfileMode"] ?: @"follow";
    if([@[@"follow",@"0",@"5",@"20",@"60"] containsObject:mode])
        js=[js stringByAppendingFormat:@";window.initialProfileMode='%@'",mode];
    [config.userContentController addUserScript:[[WKUserScript alloc] initWithSource:js injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:YES]];
    self.web=[[WKWebView alloc] initWithFrame:frame configuration:config];
    self.web.navigationDelegate=self;
    self.window.contentView=self.web;
    [self.window center];[self.window setFrameAutosaveName:@"TerrainWindow"];
    [self.window makeKeyAndOrderFront:nil];[NSApp activateIgnoringOtherApps:YES];[self load:nil];
}
- (void)userContentController:(WKUserContentController*)controller didReceiveScriptMessage:(WKScriptMessage*)message replyHandler:(void (^)(id,NSString*))reply {
    if (!message.frameInfo.mainFrame || ![message.body isKindOfClass:NSString.class]) {reply(nil,@"Invalid message");return;}
    NSString *key=message.body;
    NSUserDefaults *prefs=NSUserDefaults.standardUserDefaults;
    if([message.name isEqual:@"station"]){
        if([key isEqual:@"read"]){reply([prefs stringForKey:@"site"]?:@"",nil);return;}
        if(key.length>512){reply(nil,@"Invalid site");return;}
        [prefs setObject:key forKey:@"site"];reply(@"saved",nil);return;
    }
    if(key.length>24 || [key rangeOfString:@"^[0-9]{1,2}/[0-9]{1,5}/[0-9]{1,5}$" options:NSRegularExpressionSearch].location==NSNotFound){reply(nil,@"Invalid map request");return;}
    NSFileManager *fm=NSFileManager.defaultManager;
    NSURL *root=[[fm URLsForDirectory:NSApplicationSupportDirectory inDomains:NSUserDomainMask].firstObject URLByAppendingPathComponent:@"DX Terrain/Tiles"];
    NSURL *dest=[root URLByAppendingPathComponent:[key stringByReplacingOccurrencesOfString:@"/" withString:@"-"]];
    NSData *cache=[NSData dataWithContentsOfURL:dest];
    if(cache){reply([cache base64EncodedStringWithOptions:0],nil);return;}
    if([message.name isEqual:@"cached"]){reply(nil,@"Missing local tile. Click Build terrain with an internet connection.");return;}
    NSURL *url=[NSURL URLWithString:[NSString stringWithFormat:@"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/%@.png",key]];
    NSURLRequest *req=[NSURLRequest requestWithURL:url cachePolicy:NSURLRequestReloadIgnoringLocalCacheData timeoutInterval:25];
    [[[NSURLSession sharedSession] dataTaskWithRequest:req completionHandler:^(NSData *bytes,NSURLResponse *res,NSError *err){
        NSString *problem=nil;
        if(err)problem=err.localizedDescription;
        else if([(NSHTTPURLResponse*)res statusCode]!=200 || bytes.length<24 || bytes.length>1048576 || memcmp(bytes.bytes,"\211PNG\r\n\032\n",8))problem=@"Terrain unavailable for this area. Check your connection and retry.";
        else if(![fm createDirectoryAtURL:root withIntermediateDirectories:YES attributes:nil error:NULL] || ![bytes writeToURL:dest atomically:YES])problem=@"Could not save terrain in Application Support.";
        dispatch_async(dispatch_get_main_queue(),^{reply(problem?nil:[bytes base64EncodedStringWithOptions:0],problem);});
    }]resume];
}

- (void)exportData:(id)sender {[self.web evaluateJavaScript:@"document.getElementById('save').click()" completionHandler:nil];}
- (void)userContentController:(WKUserContentController*)controller didReceiveScriptMessage:(WKScriptMessage*)message {
    if(!message.frameInfo.mainFrame || ![message.body isKindOfClass:NSString.class] || self.window.attachedSheet)return;
    if([message.name isEqual:@"units"]){
        if([message.body isEqual:@"metric"]||[message.body isEqual:@"imperial"])
            [NSUserDefaults.standardUserDefaults setObject:message.body forKey:@"TerrainUnits"];
        return;
    }
    if([message.name isEqual:@"profileMode"]){
        if([@[@"follow",@"0",@"5",@"20",@"60"] containsObject:message.body])
            [NSUserDefaults.standardUserDefaults setObject:message.body forKey:@"TerrainProfileMode"];
        return;
    }
    NSString *csv=message.body;
    if(![csv hasPrefix:@"true_deg,"] || csv.length>1000000)return;
    NSSavePanel *panel=[NSSavePanel savePanel];
    panel.nameFieldStringValue=@"DX-Horizon.csv";
    [panel beginSheetModalForWindow:self.window completionHandler:^(NSModalResponse result){
        if(result!=NSModalResponseOK)return;
        NSError *error=nil;
        if(![csv writeToURL:panel.URL atomically:YES encoding:NSUTF8StringEncoding error:&error])[NSApp presentError:error];
    }];
}
- (void)webView:(WKWebView*)view decidePolicyForNavigationAction:(WKNavigationAction*)action decisionHandler:(void (^)(WKNavigationActionPolicy))decide {
    NSURL *url=action.request.URL;
    decide(url.isFileURL && [url.path isEqual:self.page.path]?WKNavigationActionPolicyAllow:WKNavigationActionPolicyCancel);
}
- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication*)app{return YES;}
@end
int main(){
 @autoreleasepool {
    NSApplication *app=[NSApplication sharedApplication];
    [app setActivationPolicy:NSApplicationActivationPolicyRegular];
    __attribute__((objc_precise_lifetime)) Terrain *delegate=[Terrain new];
    app.delegate=delegate; [app run];
 }
 return 0;
}
