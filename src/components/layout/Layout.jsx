import React from 'react';
import Header from './Header';
import BottomNav from './BottomNav';

const Layout = ({ children, activeTab, onTabChange, flags }) => {
    return (
        <>
            <Header />
            <div className="container">
                <main style={{
                    padding: '16px',
                    paddingTop: '76px',
                    paddingBottom: 'var(--page-bottom-space)',
                }}>
                    <div className="page-content">
                        {children}
                    </div>
                </main>
            </div>
            <BottomNav activeTab={activeTab} onTabChange={onTabChange} flags={flags} />
        </>
    );
};

export default Layout;
